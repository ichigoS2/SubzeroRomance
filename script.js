const questions = [
  {
    id: 1,
    title: "이 세계는 대체 어떻게 되어먹은 거야?",
    expression: "answer",
    pages: [
      "31년에 여름이 그냥 증발했어. 그 뒤로 5년 내내 겨울이야.",
      "그다음 해부터 주정부, 방위군, 보안관 순서로 하나씩 사라졌지.",
      "우린 지금 미네소타 최북단 라스트 스퍼라는 얼어붙은 깡촌에 갇혀 있어.",
      "달러는 불쏘시개만도 못한 쓰레기고 총알이랑 장작이 돈이야. 옆집 사람이 얼어 죽어도 콩 통조림 하나 건지겠다고 시체나 뒤지는 꼴이지."
    ]
  },
  {
    id: 2,
    title: "나는 할 줄 아는 게 없는데 어쩌지....",
    expression: "answer",
    pages: [
      "그게 뭐 어제오늘 일이야? 넌 그냥 집에서 난로 불이나 안 꺼지게 잘 보면서 내 눈앞에 붙어 있어."
    ]
  },
  {
    id: 3,
    title: "사샤에 대해서 알려 줘!",
    expression: "answer",
    pages: [
      "야, 우리가 소꿉친구로 같이 큰 세월이 몇 년인데 새삼스럽게.",
      "알렉산드르 그레이브스, 스물네 살, 세상 망하기 전엔 아버지 총기상 일 돕던 놈. 지금은 폐허나 뒤지는 수색꾼이고, 밀주 마시면서 고물 만지작거리거나 통조림 요리 개조하는 게 낙이지."
    ]
  },
  {
    id: 4,
    title: "왜 그러고 다녀? 여장한 거야?",
    expression: "answer",
    pages: [
      {
        text: "... 아무 의미도 이유도 없다고 했잖아.",
        expression: "answer"
      },
      {
        text: "한 번만 더 여장 타령 하면 오늘 밤엔 난방도 안 되는 얼음장 같은 침실에서 혼자 재운다.",
        expression: "angry"
      }
    ]
  },
  {
    id: 5,
    title: "하고 싶은 말은?",
    expression: "answer",
    pages: [
      {
        text: "라스트 스퍼 바닥 다 뒤져도 나만 한 인간 난로는 못 구해.",
        expression: "answer"
      },
      {
        text: "그러니까 얼어 죽거나 총 맞아 죽을 멍청한 짓은 절대 하지 말고,",
        expression: "answer"
      },
      {
        text: "그냥... 봄이 올 때까지 같이 있어.",
        expression: "blush"
      }
    ]
  }
];

const imageByExpression = {
  normal: "assets/sasha_normal.webp",
  angry: "assets/sasha_angry.webp",
  answer: "assets/sasha_answer.webp",
  blush: "assets/sasha_blush.webp"
};

// 표정 전환 시 깜빡임이 없도록 이미지 미리 로드
Object.values(imageByExpression).forEach((src) => {
  const preload = new Image();
  preload.src = src;
});

const $ = (id) => document.getElementById(id);
const stage = $("stage");
const introPanel = $("introPanel");
const questionPanel = $("questionPanel");
const dialoguePanel = $("dialoguePanel");
const character = $("character");
const questionList = $("questionList");
const dialogueText = $("dialogueText");
const nextIndicator = $("nextIndicator");
const progress = $("progress");
const unlockNote = $("unlockNote");
const dialogueCounter = $("dialogueCounter");

const STORAGE_KEY = "sasha-last-spur-progress-v1";
const FX_CLASSES = ["fx-angry", "fx-blush", "fx-answer", "fx-normal"];

let completed = new Set();
let activeQuestion = null;
let pageIndex = 0;
let typingTimer = null;
let fullText = "";
let visibleLength = 0;
let isTyping = false;
let view = "intro";
let currentExpression = null;

try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  if (Array.isArray(saved)) completed = new Set(saved.filter(n => [1,2,3,4,5].includes(n)));
} catch (_) {}

function saveProgress() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify([...completed])); } catch (_) {}
}

function setExpression(expression, animate = true) {
  const nextExp = imageByExpression[expression] ? expression : "normal";
  const nextSrc = imageByExpression[nextExp];

  if (currentExpression === nextExp && character.getAttribute("src") === nextSrc) {
    return;
  }

  currentExpression = nextExp;
  character.src = nextSrc;
  character.classList.toggle("is-blush", nextExp === "blush");
  character.classList.remove(...FX_CLASSES);

  if (animate) {
    void character.offsetWidth;
    character.classList.add(`fx-${nextExp}`);
  }
}

function showPanel(name, animateExpression = true) {
  view = name;
  stage.classList.remove("view-intro", "view-questions", "view-dialogue");
  stage.classList.add(`view-${name}`);

  introPanel.classList.toggle("hidden", name !== "intro");
  questionPanel.classList.toggle("hidden", name !== "questions");
  dialoguePanel.classList.toggle("hidden", name !== "dialogue");

  if (name === "intro") {
    setExpression("angry", animateExpression);
    $("sceneLabel").textContent = "A SMALL TOWN AT THE END OF THE WORLD";
  } else if (name === "questions") {
    setExpression("normal", animateExpression);
    $("sceneLabel").textContent = "A MOMENT WITH SASHA";
    renderQuestions();
  }
}

function renderQuestions() {
  const firstFourDone = [1,2,3,4].every(id => completed.has(id));
  progress.textContent = `${[1,2,3,4].filter(id => completed.has(id)).length} / 4`;
  questionList.innerHTML = "";
  questions.forEach((q) => {
    if (q.id === 5 && !firstFourDone) return;
    const done = completed.has(q.id);
    const button = document.createElement("button");
    button.className = "question-button" + (done ? " done" : "");
    button.type = "button";
    button.innerHTML = `
      <span class="question-number">0${q.id}</span>
      <span class="question-title"></span>
      <span class="question-status">${done ? "✓" : "↗"}</span>`;
    button.querySelector(".question-title").textContent = q.title;
    button.addEventListener("click", () => startQuestion(q.id));
    questionList.appendChild(button);
  });
  unlockNote.textContent = firstFourDone
    ? "새로운 질문이 나타났다. 사샤에게 마지막으로 말을 걸어 보자."
    : "네 가지 질문을 모두 확인하면 새로운 질문이 나타난다.";
}

function startQuestion(id) {
  const q = questions.find(item => item.id === id);
  if (!q || (id === 5 && ![1,2,3,4].every(n => completed.has(n)))) return;
  activeQuestion = q;
  pageIndex = 0;
  showPanel("dialogue");
  $("sceneLabel").textContent = `QUESTION 0${id}`;
  showPage();
}

function showPage() {
  clearInterval(typingTimer);
  const q = activeQuestion;
  if (!q) return;

  const rawPage = q.pages[pageIndex];
  const pageText = typeof rawPage === "string" ? rawPage : rawPage.text;
  const pageExpression = (typeof rawPage === "object" && rawPage.expression) || q.expression || "normal";

  setExpression(pageExpression, true);

  fullText = pageText;
  visibleLength = 0;
  isTyping = true;
  dialogueText.textContent = "";
  nextIndicator.classList.remove("visible");
  dialogueCounter.textContent = `${String(pageIndex + 1).padStart(2, "0")} / ${String(q.pages.length).padStart(2, "0")}`;
  typingTimer = window.setInterval(() => {
    visibleLength += 1;
    dialogueText.textContent = fullText.slice(0, visibleLength);
    if (visibleLength >= fullText.length) finishTyping();
  }, 27);
}

function finishTyping() {
  clearInterval(typingTimer);
  isTyping = false;
  dialogueText.textContent = fullText;
  nextIndicator.classList.add("visible");
}

function advanceDialogue() {
  if (view !== "dialogue") return;
  if (isTyping) {
    finishTyping();
    return;
  }
  if (pageIndex < activeQuestion.pages.length - 1) {
    pageIndex += 1;
    showPage();
  } else {
    completed.add(activeQuestion.id);
    saveProgress();
    activeQuestion = null;
    showPanel("questions");
  }
}

$("startButton").addEventListener("click", () => showPanel("questions"));
$("dialogueCopy").addEventListener("click", advanceDialogue);
$("dialogueCopy").addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    advanceDialogue();
  }
});
$("backButton").addEventListener("click", (event) => {
  event.stopPropagation();
  clearInterval(typingTimer);
  activeQuestion = null;
  showPanel("questions");
});
$("resetButton").addEventListener("click", () => {
  if (!confirm("모든 질문의 진행 상황을 초기화할까?")) return;
  completed.clear();
  saveProgress();
  activeQuestion = null;
  clearInterval(typingTimer);
  showPanel("intro", true);
});

showPanel("intro", false);
