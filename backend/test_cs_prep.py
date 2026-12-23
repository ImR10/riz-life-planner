import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.db import connect, migrate, seed
from app.main import app
from app.summary import SummaryText
from test_support import setup_test_database

setUpModule = setup_test_database


class CsPrepTests(unittest.TestCase):
    day = "2024-12-15"
    problem = "/api/cs/problems/1"  # Two Sum

    def setUp(self):
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        self.attempt_ids = []
        self.original = self.two_sum()["completed"]
        self.addCleanup(self.restore)

    def restore(self):
        with connect() as db:
            db.execute("DELETE FROM cs_attempts WHERE id = ANY(%s)", (self.attempt_ids,))
            db.execute("UPDATE cs_problems SET completed=%s WHERE number=1", (self.original,))

    def roadmap(self):
        result = self.client.get("/api/cs")
        self.assertEqual(result.status_code, 200, result.text)
        return result.json()

    def two_sum(self):
        return next(p for p in self.roadmap()["problems"] if p["number"] == 1)

    def complete(self, value):
        response = self.client.put(self.problem + "/completion", json={"completed": value})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["completed"], value)

    def log(self, outcome, **changes):
        data = {"day": self.day, "outcome": outcome, "confidence": 2, **changes}
        response = self.client.post(self.problem + "/attempts", json=data)
        self.assertEqual(response.status_code, 201, response.text)
        self.attempt_ids.append(response.json()["id"])
        return response.json()

    def test_catalog_has_all_topics_and_verified_supplement(self):
        problems = self.roadmap()["problems"]
        self.assertEqual(len(problems), 150)
        self.assertEqual(len({p["topic"] for p in problems}), 18)
        self.assertEqual(len({p["url"] for p in problems}), 150)
        trees = next(p for p in problems if p["number"] == 1448)
        self.assertEqual((trees["topic"], trees["title"], trees["difficulty"]),
                         ("Trees", "Count Good Nodes in Binary Tree", "Medium"))
        for problem in problems:
            self.assertRegex(problem["url"], r"^https://(leetcode\.com|neetcode\.io)/problems/")

    def test_manual_progress_survives_repeated_migration(self):
        def counts():
            problems = self.roadmap()["problems"]
            topic = [p for p in problems if p["topic"] == "Arrays and Hashing"]
            return sum(p["completed"] for p in topic), sum(p["completed"] for p in problems)

        self.complete(False)
        before = counts()
        self.complete(True)
        self.complete(True)
        with connect() as db:
            migrate(db)
        self.assertEqual(counts(), (before[0] + 1, before[1] + 1))
        self.complete(False)
        self.assertEqual(counts(), before)

    def test_multiple_attempts_mark_complete_and_status_can_be_cleared(self):
        self.complete(False)
        self.log("unsolved", notes="Try again")
        self.assertTrue(self.two_sum()["completed"])
        self.complete(False)
        latest = self.log("independent", minutes=25, confidence=3)
        self.assertTrue(self.two_sum()["completed"])
        history = self.client.get(self.problem + "/attempts").json()
        rows = [a for a in history if a["id"] in self.attempt_ids]
        self.assertEqual([a["outcome"] for a in rows], ["independent", "unsolved"])
        self.assertEqual((rows[0]["minutes"], rows[0]["confidence"], rows[1]["notes"]),
                         (25, 3, "Try again"))
        self.assertEqual(self.two_sum()["last_attempted"], self.day)
        daily_practice = {"day": self.day, "count": 2, "problem_count": 1}
        self.assertEqual(latest["practice"], daily_practice)
        self.assertIn(daily_practice, self.roadmap()["practice"])

    def test_exact_attempt_details_and_legacy_minutes(self):
        self.log("hint", duration_seconds=89, language="Java")
        self.log("solution", minutes=9, language=None)
        self.log("independent", duration_seconds=4324, language="Python")
        attempts = self.client.get(self.problem + "/attempts").json()
        rows = [row for row in attempts if row["id"] in self.attempt_ids]
        self.assertEqual([(r["minutes"], r["duration_seconds"], r["language"]) for r in rows],
                         [(None, 4324, "Python"), (9, None, None), (None, 89, "Java")])
        response = self.client.post(self.problem + "/attempts", json={
            "day": self.day, "outcome": "hint", "confidence": 2, "minutes": 2,
            "duration_seconds": 89,
        })
        self.assertEqual(response.status_code, 422)

    def test_edit_attempt_updates_history_and_practice_without_marking_complete(self):
        original = self.log("hint", notes="First draft", minutes=9)
        self.complete(False)
        url = self.problem + f"/attempts/{original['id']}"
        revised = {"day": "2024-12-14", "outcome": "solution", "confidence": 3,
                   "duration_seconds": 89, "language": "Java", "notes": "Revised"}
        wrong_problem = f"/api/cs/problems/217/attempts/{original['id']}"
        self.assertEqual(self.client.put(wrong_problem, json=revised).status_code, 404)
        self.assertEqual(self.client.put(url, json=revised | {"confidence": 4}).status_code, 422)
        response = self.client.put(url, json=revised)
        self.assertEqual(response.status_code, 200, response.text)
        edited = response.json()
        self.assertEqual(edited["attempt"], {
            **{key: value for key, value in original.items() if key != "practice"},
            **revised, "minutes": None,
        })
        self.assertEqual(edited["previous_day"], self.day)
        self.assertEqual(edited["practice"], [{"day": revised["day"], "count": 1, "problem_count": 1}])
        self.assertEqual(self.client.get(self.problem + "/attempts").json(), [edited["attempt"]])
        self.assertFalse(self.two_sum()["completed"])
        self.assertEqual(self.two_sum()["last_attempted"], revised["day"])
        self.assertFalse(any(row["day"] == self.day for row in self.roadmap()["practice"]))

    def test_attempt_notes_can_be_edited_and_cleared(self):
        self.log("hint", notes="First draft")
        attempt_id = self.attempt_ids[-1]
        notes_url = self.problem + f"/attempts/{attempt_id}/notes"
        other_problem = f"/api/cs/problems/217/attempts/{attempt_id}/notes"
        before = next(row for row in self.client.get(self.problem + "/attempts").json()
                      if row["id"] == attempt_id)
        self.assertEqual(before["language"], "Python")
        self.assertEqual(self.client.patch(other_problem, json={"notes": "Wrong problem"}).status_code, 404)
        self.assertEqual(self.client.patch(notes_url, json={"notes": "Updated notes"}).json(),
                         before | {"notes": "Updated notes"})
        self.assertEqual(self.client.patch(notes_url, json={"notes": ""}).json(), before | {"notes": ""})

    def test_invalid_attempts_are_rejected(self):
        data = {"day": self.day, "outcome": "hint", "confidence": 2}
        for invalid in ({"day": "2024-02-30"}, {"outcome": "unknown"}, {"confidence": 0},
                        {"confidence": 4}, {"minutes": -1}, {"notes": "x" * 4001},
                        {"completed": True}):
            with self.subTest(invalid=list(invalid)):
                response = self.client.post(self.problem + "/attempts", json=data | invalid)
                self.assertEqual(response.status_code, 422)
        self.assertEqual(self.client.post("/api/cs/problems/0/attempts", json=data).status_code, 404)

    @patch("app.summary.generate", return_value=SummaryText(summary="Practice summary"))
    def test_summary_uses_cs_task_counts_and_in_range_attempts(self, generate):
        self.log("solution", notes="Private notes")
        self.log("unsolved", day="2024-12-14")
        with connect() as db:
            seed(db)
        areas = {area["starter_key"]: area["id"] for area in self.client.get("/api/areas").json()}
        for starter, day in [("cs", self.day), ("cs", "2024-12-22"), ("rivet", self.day)]:
            task = self.client.post("/api/tasks", json={
                "area_id": areas[starter], "title": "Private task title",
                "week_start": day, "planned_day": day,
            })
            self.assertEqual(task.status_code, 201, task.text)
            self.addCleanup(self.client.delete, "/api/tasks/" + str(task.json()["id"]))
        response = self.client.post("/api/cs/summary", json={"scope": "week", "today": self.day})
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["summary"], "Practice summary")
        data = generate.call_args.args[0]
        self.assertEqual(set(data), {"start", "end", "total", "completed", "problem_count",
                                    "attempts", "progress", "tasks"})
        self.assertEqual(data["tasks"], {"open": 1, "completed": 0})
        self.assertEqual(data["total"], 1)
        self.assertEqual(data["attempts"], [
            {"topic": "Arrays and Hashing", "outcome": "solution", "attempts": 1}
        ])
        for row in data["progress"]:
            self.assertEqual(set(row), {"topic", "completed", "problems"})
