alter table public.problems
  add column is_active boolean not null default true;

update public.problems
set is_active = false;

update public.problems as problem
set is_active = true
from (values
  ('arrays-strings', 'Best Time to Buy and Sell Stock'),
  ('arrays-strings', 'Product of Array Except Self'),
  ('arrays-strings', 'Maximum Subarray'),
  ('arrays-strings', 'Left Rotation'),

  ('two-pointers', 'Valid Palindrome'),
  ('two-pointers', 'Two Sum II - Input Array Is Sorted'),
  ('two-pointers', '3Sum'),
  ('two-pointers', 'Triple sum'),

  ('sliding-window', 'Longest Substring Without Repeating Characters'),
  ('sliding-window', 'Minimum Size Subarray Sum'),
  ('sliding-window', 'Minimum Window Substring'),
  ('sliding-window', 'Bear and Steady Gene'),

  ('hashmap-set', 'Two Sum'),
  ('hashmap-set', 'Valid Anagram'),
  ('hashmap-set', 'Group Anagrams'),
  ('hashmap-set', 'Sherlock and Anagrams'),

  ('stack-queue', 'Valid Parentheses'),
  ('stack-queue', 'Min Stack'),
  ('stack-queue', 'Queue using Two Stacks'),
  ('stack-queue', 'Largest Rectangle'),

  ('binary-search', 'Binary Search'),
  ('binary-search', 'Search in Rotated Sorted Array'),
  ('binary-search', 'Koko Eating Bananas'),
  ('binary-search', 'Minimum Time Required'),

  ('sorting-searching', 'Sort an Array'),
  ('sorting-searching', 'Sort Colors'),
  ('sorting-searching', 'Quicksort 1 - Partition'),
  ('sorting-searching', 'Counting Sort 1'),

  ('linked-list', 'Reverse Linked List'),
  ('linked-list', 'Linked List Cycle'),
  ('linked-list', 'Add Two Numbers'),
  ('linked-list', 'Reverse a linked list'),

  ('trees-bst', 'Maximum Depth of Binary Tree'),
  ('trees-bst', 'Validate Binary Search Tree'),
  ('trees-bst', 'Kth Smallest Element in a BST'),
  ('trees-bst', 'Tree: Level Order Traversal'),

  ('recursion-backtracking', 'Subsets'),
  ('recursion-backtracking', 'Combination Sum'),
  ('recursion-backtracking', 'N-Queens'),
  ('recursion-backtracking', 'Crossword Puzzle'),

  ('heaps', 'Last Stone Weight'),
  ('heaps', 'Kth Largest Element in an Array'),
  ('heaps', 'Find Median from Data Stream'),
  ('heaps', 'QHEAP1'),

  ('graphs', 'Number of Islands'),
  ('graphs', 'Course Schedule'),
  ('graphs', 'Word Ladder'),
  ('graphs', 'BFS: Shortest Reach in a Graph'),

  ('dynamic-programming', 'Climbing Stairs'),
  ('dynamic-programming', 'House Robber'),
  ('dynamic-programming', 'Coin Change'),
  ('dynamic-programming', 'Max Array Sum'),

  ('greedy', 'Assign Cookies'),
  ('greedy', 'Jump Game'),
  ('greedy', 'Non-overlapping Intervals'),
  ('greedy', 'Greedy Florist')
) as selected(topic_slug, title)
where problem.topic_slug = selected.topic_slug
  and problem.title = selected.title;
