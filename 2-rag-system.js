import readline from "readline";
import {
  loadJSON,
  createEmbedding,
  getChatCompletion,
  cosineSimilarity,
} from "./utils.js";

// ---------------------- Retrieve top relevant chunks ----------------------
async function retrieveRelevantChunks(query, topK = 3) {
  const index = await loadJSON("./knowledge-base-index.json");
  const queryEmbedding = await createEmbedding(query);

  const similarChunks = index.map((item) => ({
    ...item,
    similarityScore: cosineSimilarity(queryEmbedding, item.embedding),
  }));

  similarChunks.sort((a, b) => b.similarityScore - a.similarityScore);
  return similarChunks.slice(0, topK);
}

// ---------------------- Answer a query ----------------------
async function answerQuery(question) {
  const relevantChunks = await retrieveRelevantChunks(question);

  // Construct context
  const context = relevantChunks.map((chunk) => chunk.text).join("\n\n---\n\n");
  const messages = [
    {
      role: "system",
      content:
        "You are a helpful AI assistant. Use the provided context to answer the question.",
    },
    {
      role: "user",
      content: `Context:\n${context}\n\nQuestion: ${question}`,
    },
  ];

  const result = await getChatCompletion(messages);
  console.log("\nAnswer:\n", result.content);

  // Show top sources
  console.log("\nTop Sources:");
  relevantChunks.forEach((chunk, i) => {
    console.log(
      `${i + 1}. ${
        chunk.filename
      } | Similarity: ${chunk.similarityScore.toFixed(2)}`
    );
  });

  // Show token usage
  console.log("\nTokens used:", result.usage.total_tokens);

  // Ask if user wants to view full documents
  const rl2 = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  rl2.question("\nView full source documents? (yes/no): ", (answer) => {
    if (answer.toLowerCase() === "yes") {
      relevantChunks.forEach((chunk) => {
        console.log(`\n--- ${chunk.filename} ---\n${chunk.text}\n`);
      });
    }
    rl2.close();
  });
}

// ---------------------- CLI for interactive questions ----------------------
function startCLI() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  function ask() {
    rl.question("\nAsk a question (or type 'exit'): ", async (question) => {
      if (question.toLowerCase() === "exit") {
        rl.close();
        return;
      }
      await answerQuery(question);
      ask();
    });
  }

  ask();
}

// ---------------------- Evaluation with 10 test questions ----------------------
async function evaluation() {
  const testQuestions = [
    {
      question: "What is Narrow AI?",
      expected: "systems designed to perform a single task",
    },
    {
      question: "What is General AI?",
      expected:
        "machines capable of understanding, learning, and performing any intellectual task",
    },
    {
      question: "What is machine learning?",
      expected: "improve their performance on a task through experience",
    },
    {
      question: "What is deep learning?",
      expected: "artificial neural networks with many layers",
    },
    {
      question: "Give examples of AI tasks",
      expected: "medical diagnosis to self-driving cars",
    },
    {
      question: "What is the goal of AI?",
      expected: "create machines that can think and act intelligently",
    },
    {
      question: "What does reinforcement learning do?",
      expected:
        "make sequential decisions based on feedback from the environment",
    },
    {
      question: "What are some ethical concerns in AI?",
      expected: "privacy, fairness, transparency, and the future of work",
    },
    {
      question: "How do expert systems work?",
      expected: "rely on rule-based logic to solve specialized problems",
    },
    {
      question: "What is the difference between Narrow AI and General AI?",
      expected: "Narrow AI vs General AI",
    },
  ];

  let totalScore = 0;

  for (const q of testQuestions) {
    const relevantChunks = await retrieveRelevantChunks(q.question);
    // Simple relevance scoring: 1 if any chunk text contains expected answer, else 0
    const score = relevantChunks.some((chunk) =>
      chunk.text.includes(q.expected)
    )
      ? 1
      : 0;
    totalScore += score;
    console.log(`Question: ${q.question}`);
    console.log(`Expected: ${q.expected}`);
    console.log(`Score: ${score}`);
    console.log("-".repeat(40));
  }

  console.log("Total evaluation score:", totalScore, "/ 10");
}

// ---------------------- Main ----------------------
async function main() {
  console.log("=== Smart Document Q&A System ===");
  console.log("1. Start interactive CLI");
  console.log("2. Run evaluation with test questions");

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  rl.question("\nChoose option (1 or 2): ", async (option) => {
    rl.close();
    if (option === "1") {
      startCLI();
    } else if (option === "2") {
      await evaluation();
    } else {
      console.log("Invalid option. Exiting.");
    }
  });
}

main();
