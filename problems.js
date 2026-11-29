// Each problem: the user writes a JS function named `fn`. Tests call it with `args`.
// `sortResult` makes order not matter for array answers.
const PROBLEMS = [
  {
    id: "two-sum",
    title: "Two Sum",
    difficulty: "Easy",
    fn: "twoSum",
    description:
      "Given an array of integers <code>nums</code> and an integer <code>target</code>, return the indices of the two numbers that add up to <code>target</code>. Exactly one solution exists, and you may not use the same element twice. Any order is fine.",
    examples: ["twoSum([2,7,11,15], 9) → [0,1]", "twoSum([3,2,4], 6) → [1,2]"],
    starter: "function twoSum(nums, target) {\n  \n}",
    sortResult: true,
    tests: [
      { args: [[2, 7, 11, 15], 9], expected: [0, 1] },
      { args: [[3, 2, 4], 6], expected: [1, 2] },
      { args: [[3, 3], 6], expected: [0, 1] },
      { args: [[-1, -2, -3, -4, -5], -8], expected: [2, 4] },
      { args: [[0, 4, 3, 0], 0], expected: [0, 3] },
    ],
  },
  {
    id: "valid-parentheses",
    title: "Valid Parentheses",
    difficulty: "Easy",
    fn: "isValid",
    description:
      "Given a string <code>s</code> containing just the characters <code>()[]{}</code>, return <code>true</code> if every bracket is closed by the same type of bracket in the correct order.",
    examples: ['isValid("()[]{}") → true', 'isValid("(]") → false', 'isValid("([])") → true'],
    starter: "function isValid(s) {\n  \n}",
    tests: [
      { args: ["()"], expected: true },
      { args: ["()[]{}"], expected: true },
      { args: ["(]"], expected: false },
      { args: ["([)]"], expected: false },
      { args: ["{[]}"], expected: true },
      { args: ["("], expected: false },
      { args: ["))"], expected: false },
    ],
  },
  {
    id: "max-subarray",
    title: "Maximum Subarray",
    difficulty: "Medium",
    fn: "maxSubArray",
    description:
      "Given an integer array <code>nums</code>, find the contiguous subarray with the largest sum and return that sum.",
    examples: ["maxSubArray([-2,1,-3,4,-1,2,1,-5,4]) → 6", "maxSubArray([5,4,-1,7,8]) → 23"],
    starter: "function maxSubArray(nums) {\n  \n}",
    tests: [
      { args: [[-2, 1, -3, 4, -1, 2, 1, -5, 4]], expected: 6 },
      { args: [[1]], expected: 1 },
      { args: [[5, 4, -1, 7, 8]], expected: 23 },
      { args: [[-3, -1, -2]], expected: -1 },
    ],
  },
  {
    id: "palindrome",
    title: "Valid Palindrome",
    difficulty: "Easy",
    fn: "isPalindrome",
    description:
      "A phrase is a palindrome if, after lowercasing it and removing every non-alphanumeric character, it reads the same forward and backward. Return <code>true</code> if <code>s</code> is a palindrome.",
    examples: ['isPalindrome("A man, a plan, a canal: Panama") → true', 'isPalindrome("race a car") → false'],
    starter: "function isPalindrome(s) {\n  \n}",
    tests: [
      { args: ["A man, a plan, a canal: Panama"], expected: true },
      { args: ["race a car"], expected: false },
      { args: [" "], expected: true },
      { args: ["0P"], expected: false },
      { args: ["ab_a"], expected: true },
    ],
  },
  {
    id: "climb-stairs",
    title: "Climbing Stairs",
    difficulty: "Easy",
    fn: "climbStairs",
    description:
      "You are climbing a staircase with <code>n</code> steps. Each time you can climb 1 or 2 steps. In how many distinct ways can you reach the top?",
    examples: ["climbStairs(2) → 2", "climbStairs(3) → 3"],
    starter: "function climbStairs(n) {\n  \n}",
    tests: [
      { args: [1], expected: 1 },
      { args: [2], expected: 2 },
      { args: [3], expected: 3 },
      { args: [5], expected: 8 },
      { args: [45], expected: 1836311903 },
    ],
  },
  {
    id: "best-time-stock",
    title: "Best Time to Buy and Sell Stock",
    difficulty: "Easy",
    fn: "maxProfit",
    description:
      "<code>prices[i]</code> is a stock's price on day <code>i</code>. Pick one day to buy and a later day to sell. Return the maximum profit, or <code>0</code> if no profit is possible.",
    examples: ["maxProfit([7,1,5,3,6,4]) → 5", "maxProfit([7,6,4,3,1]) → 0"],
    starter: "function maxProfit(prices) {\n  \n}",
    tests: [
      { args: [[7, 1, 5, 3, 6, 4]], expected: 5 },
      { args: [[7, 6, 4, 3, 1]], expected: 0 },
      { args: [[2, 4, 1]], expected: 2 },
      { args: [[1]], expected: 0 },
    ],
  },
  {
    id: "group-anagrams-count",
    title: "Valid Anagram",
    difficulty: "Easy",
    fn: "isAnagram",
    description:
      "Given two strings <code>s</code> and <code>t</code>, return <code>true</code> if <code>t</code> is an anagram of <code>s</code> (same letters, same counts).",
    examples: ['isAnagram("anagram", "nagaram") → true', 'isAnagram("rat", "car") → false'],
    starter: "function isAnagram(s, t) {\n  \n}",
    tests: [
      { args: ["anagram", "nagaram"], expected: true },
      { args: ["rat", "car"], expected: false },
      { args: ["a", "ab"], expected: false },
      { args: ["aacc", "ccac"], expected: false },
      { args: ["", ""], expected: true },
    ],
  },
  {
    id: "binary-search",
    title: "Binary Search",
    difficulty: "Easy",
    fn: "search",
    description:
      "Given a sorted array of distinct integers <code>nums</code> and a <code>target</code>, return the index of <code>target</code>, or <code>-1</code> if it isn't there. Aim for O(log n).",
    examples: ["search([-1,0,3,5,9,12], 9) → 4", "search([-1,0,3,5,9,12], 2) → -1"],
    starter: "function search(nums, target) {\n  \n}",
    tests: [
      { args: [[-1, 0, 3, 5, 9, 12], 9], expected: 4 },
      { args: [[-1, 0, 3, 5, 9, 12], 2], expected: -1 },
      { args: [[5], 5], expected: 0 },
      { args: [[1, 3], 3], expected: 1 },
      { args: [[], 1], expected: -1 },
    ],
  },
  {
    id: "product-except-self",
    title: "Product of Array Except Self",
    difficulty: "Medium",
    fn: "productExceptSelf",
    description:
      "Return an array <code>answer</code> where <code>answer[i]</code> is the product of every element of <code>nums</code> except <code>nums[i]</code>. Don't use division.",
    examples: ["productExceptSelf([1,2,3,4]) → [24,12,8,6]", "productExceptSelf([-1,1,0,-3,3]) → [0,0,9,0,0]"],
    starter: "function productExceptSelf(nums) {\n  \n}",
    tests: [
      { args: [[1, 2, 3, 4]], expected: [24, 12, 8, 6] },
      { args: [[-1, 1, 0, -3, 3]], expected: [0, 0, 9, 0, 0] },
      { args: [[2, 3]], expected: [3, 2] },
    ],
  },
  {
    id: "longest-substring",
    title: "Longest Substring Without Repeating Characters",
    difficulty: "Medium",
    fn: "lengthOfLongestSubstring",
    description:
      "Given a string <code>s</code>, return the length of the longest substring that has no repeated characters.",
    examples: ['lengthOfLongestSubstring("abcabcbb") → 3', 'lengthOfLongestSubstring("pwwkew") → 3'],
    starter: "function lengthOfLongestSubstring(s) {\n  \n}",
    tests: [
      { args: ["abcabcbb"], expected: 3 },
      { args: ["bbbbb"], expected: 1 },
      { args: ["pwwkew"], expected: 3 },
      { args: [""], expected: 0 },
      { args: ["dvdf"], expected: 3 },
      { args: ["abba"], expected: 2 },
    ],
  },
];

if (typeof module !== "undefined") module.exports = PROBLEMS;
