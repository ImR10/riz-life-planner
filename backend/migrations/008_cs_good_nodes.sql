-- The tracker left entry 150 blank. This is the one remaining problem in
-- NeetCode's 150 list. Preserve progress if it has already been added.
INSERT INTO cs_problems (position, number, title, topic, difficulty, url)
VALUES (150, 1448, 'Count Good Nodes in Binary Tree', 'Trees', 'Medium',
        'https://leetcode.com/problems/count-good-nodes-in-binary-tree/')
ON CONFLICT (number) DO NOTHING;
