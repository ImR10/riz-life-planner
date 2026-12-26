import json
from typing import Any
from urllib.parse import urlsplit

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field, field_validator
from psycopg.types.json import Jsonb
from .db import connect
from .notes import active_area

router = APIRouter(prefix="/api/areas/{area_id}/documents", tags=["documents"])
EMPTY = {"type": "doc", "content": [{"type": "paragraph"}]}
NODES = {"doc", "paragraph", "text", "heading", "bulletList", "orderedList",
         "listItem", "hardBreak", "horizontalRule", "blockquote", "codeBlock"}
MARKS = {"bold", "italic", "strike", "code", "link", "underline"}


class Document(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=False)
    title: str = Field(min_length=1, max_length=200)
    body: dict[str, Any] = Field(default_factory=lambda: EMPTY)

    @field_validator("title")
    @classmethod
    def title_required(cls, value):
        if not value.strip():
            raise ValueError("Give your note a title.")
        return value.strip()

    @field_validator("body")
    @classmethod
    def body_valid(cls, value):
        if value.get("type") != "doc" or len(json.dumps(value)) > 1000000:
            raise ValueError("Document is invalid or too large.")
        def visit(node, depth=0):
            if depth > 40 or not isinstance(node, dict) or node.get("type") not in NODES:
                raise ValueError("Unsupported document structure.")
            if node["type"] == "text" and not isinstance(node.get("text"), str):
                raise ValueError("Invalid text.")
            if not isinstance(node.get("content", []), list) or not isinstance(node.get("marks", []), list):
                raise ValueError("Invalid document children or formatting.")
            for mark in node.get("marks", []):
                if not isinstance(mark, dict) or mark.get("type") not in MARKS:
                    raise ValueError("Unsupported formatting.")
                if mark["type"] == "link":
                    if not isinstance(mark.get("attrs", {}), dict):
                        raise ValueError("Invalid link attributes.")
                    href = mark.get("attrs", {}).get("href", "")
                    if not isinstance(href, str) or urlsplit(href).scheme.lower() not in {"https", "http", "mailto"}:
                        raise ValueError("Use an http, https, or mailto link.")
            for child in node.get("content", []):
                visit(child, depth + 1)
        visit(value)
        return value


class UpdateDocument(Document):
    revision: int = Field(gt=0)


@router.get("")
def listing(area_id: int):
    with connect() as db:
        active_area(db, area_id)
        return db.execute(
            "SELECT * FROM note_documents WHERE area_id=%s ORDER BY updated_at DESC,id DESC",
            (area_id,)).fetchall()


@router.post("", status_code=201)
def create(area_id: int, document: Document):
    with connect() as db:
        active_area(db, area_id)
        return db.execute(
            "INSERT INTO note_documents (area_id,title,body) VALUES (%s,%s,%s) RETURNING *",
            (area_id, document.title, Jsonb(document.body))).fetchone()


@router.get("/{document_id}")
def read(area_id: int, document_id: int):
    with connect() as db:
        active_area(db, area_id)
        row = db.execute("SELECT * FROM note_documents WHERE area_id=%s AND id=%s",
                         (area_id, document_id)).fetchone()
        if not row:
            raise HTTPException(404, "Note unavailable.")
        return row


@router.put("/{document_id}")
def update(area_id: int, document_id: int, document: UpdateDocument):
    with connect() as db:
        active_area(db, area_id)
        row = db.execute(
            """UPDATE note_documents SET title=%s,body=%s,revision=revision+1,updated_at=now()
               WHERE id=%s AND area_id=%s AND revision=%s RETURNING *""",
            (document.title, Jsonb(document.body), document_id, area_id, document.revision)
        ).fetchone()
        if row:
            return row
        exists = db.execute("SELECT 1 FROM note_documents WHERE id=%s AND area_id=%s",
                            (document_id, area_id)).fetchone()
        raise HTTPException(409 if exists else 404,
                            "This note changed elsewhere. Your draft has been preserved."
                            if exists else "Note unavailable.")
