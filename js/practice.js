/* ── PRACTICE.JS ── */

const PRACTICE_SETS = {
  'algebra': {
    title: 'Algebra Fundamentals',
    questions: [
      {
        q: 'If 3x + 7 = 22, what is the value of x?',
        opts: ['3', '5', '7', '9'],
        answer: 1,
        explanation: 'Subtract 7 from both sides: 3x = 15. Divide by 3: x = 5.'
      },
      {
        q: 'What is the slope of the line y = 4x − 3?',
        opts: ['-3', '4', '3', '-4'],
        answer: 1,
        explanation: 'In y = mx + b form, m is the slope. Here m = 4.'
      },
      {
        q: 'Solve for y: 2y − 6 = 10',
        opts: ['2', '4', '8', '9'],
        answer: 2,
        explanation: '2y = 10 + 6 = 16, so y = 8.'
      },
      {
        q: 'If 5(x − 2) = 20, what is x?',
        opts: ['4', '5', '6', '7'],
        answer: 2,
        explanation: '5x − 10 = 20 → 5x = 30 → x = 6.'
      },
      {
        q: 'Which equation represents "three less than twice a number is eleven"?',
        opts: ['2n − 3 = 11', '3 − 2n = 11', '2n + 3 = 11', '3n − 2 = 11'],
        answer: 0,
        explanation: '"Twice a number" = 2n. "Three less than" means subtract 3: 2n − 3 = 11.'
      }
    ]
  },
  'advanced-math': {
    title: 'Advanced Math',
    questions: [
      {
        q: 'What are the solutions to x² − 5x + 6 = 0?',
        opts: ['x = 1 and x = 6', 'x = 2 and x = 3', 'x = −2 and x = −3', 'x = −1 and x = 6'],
        answer: 1,
        explanation: 'Factor: (x − 2)(x − 3) = 0, so x = 2 or x = 3.'
      },
      {
        q: 'Which of the following is equivalent to (x + 3)²?',
        opts: ['x² + 9', 'x² + 6x + 9', 'x² + 3x + 9', 'x² + 6x + 6'],
        answer: 1,
        explanation: '(x + 3)² = x² + 2(3)x + 3² = x² + 6x + 9.'
      },
      {
        q: 'If f(x) = x² + 2x − 8, what is f(3)?',
        opts: ['7', '9', '11', '13'],
        answer: 0,
        explanation: 'f(3) = 9 + 6 − 8 = 7.'
      }
    ]
  },
  'data-stats': {
    title: 'Data & Statistics',
    questions: [
      {
        q: 'The scores on a test are: 72, 85, 90, 60, 73. What is the median?',
        opts: ['72', '73', '80', '85'],
        answer: 1,
        explanation: 'Arrange in order: 60, 72, 73, 85, 90. The middle value is 73.'
      },
      {
        q: 'What does a correlation of r = −0.95 indicate?',
        opts: ['Weak positive relationship', 'Strong positive relationship', 'Weak negative relationship', 'Strong negative relationship'],
        answer: 3,
        explanation: 'A correlation close to −1 indicates a strong negative (inverse) linear relationship.'
      },
      {
        q: 'A survey shows 40% of students prefer math. If 250 students are surveyed, how many prefer math?',
        opts: ['60', '80', '100', '120'],
        answer: 2,
        explanation: '40% of 250 = 0.40 × 250 = 100.'
      }
    ]
  },
  'reading': {
    title: 'Reading Comprehension',
    questions: [
      {
        q: 'The phrase "the author implies" in a question asks you to:',
        opts: [
          'Find a directly stated fact',
          'Identify a conclusion not explicitly stated',
          'Define a vocabulary word',
          'Summarize the entire passage'
        ],
        answer: 1,
        explanation: '"Implies" means suggested but not directly stated — you need to make an inference.'
      },
      {
        q: 'Which statement best describes the purpose of a "central idea" question?',
        opts: [
          'To test knowledge of grammar rules',
          'To identify the main point of the passage',
          'To find supporting details',
          'To analyze the author\'s tone only'
        ],
        answer: 1,
        explanation: 'Central idea questions ask you to identify the primary argument or theme of the passage.'
      }
    ]
  },
  'grammar': {
    title: 'Grammar & Usage',
    questions: [
      {
        q: 'Which sentence is grammatically correct?',
        opts: [
          'Neither the teachers nor the principal were informed.',
          'Neither the teachers nor the principal was informed.',
          'Neither the teachers or the principal was informed.',
          'Neither the teachers or the principal were informed.'
        ],
        answer: 1,
        explanation: 'With "neither…nor", the verb agrees with the noun closest to it ("principal" → singular → "was").'
      },
      {
        q: 'Choose the correct punctuation: "She studied hard __ she still failed the test."',
        opts: [
          'She studied hard, yet she still failed the test.',
          'She studied hard; yet she still failed the test.',
          'She studied hard yet she still failed the test.',
          'She studied hard — yet, she still failed the test.'
        ],
        answer: 0,
        explanation: '"Yet" functioning as a coordinating conjunction uses a comma before it when joining two independent clauses.'
      }
    ]
  },
  'geometry': {
    title: 'Geometry & Trigonometry',
    questions: [
      {
        q: 'What is the area of a circle with radius 7? (Use π ≈ 3.14)',
        opts: ['43.96', '153.86', '21.98', '78.5'],
        answer: 1,
        explanation: 'Area = πr² = 3.14 × 49 ≈ 153.86.'
      },
      {
        q: 'In a right triangle, if sin(θ) = 3/5, what is cos(θ)?',
        opts: ['3/4', '4/5', '5/3', '4/3'],
        answer: 1,
        explanation: 'Using the Pythagorean identity: cos²θ = 1 − sin²θ = 1 − 9/25 = 16/25 → cos(θ) = 4/5.'
      }
    ]
  },
  'strategy': {
    title: 'Process of Elimination',
    questions: [
      {
        q: 'When you don\'t know the answer to a question on the SAT, you should:',
        opts: [
          'Skip it and leave it blank',
          'Always choose C',
          'Eliminate clearly wrong answers and make an educated guess',
          'Spend as long as needed until sure'
        ],
        answer: 2,
        explanation: 'The SAT does not penalize wrong answers. Eliminate obviously wrong choices and guess from the remaining options.'
      },
      {
        q: 'Which approach is best for a long reading passage?',
        opts: [
          'Read the passage word-for-word before looking at questions',
          'Skip the passage entirely',
          'Read the questions first, then find evidence in the passage',
          'Only read the first sentence of each paragraph'
        ],
        answer: 2,
        explanation: 'Reading questions first helps focus your reading and saves time by directing you to relevant sections.'
      }
    ]
  },
  'full-test': {
    title: 'Full-Length Practice Test',
    questions: [
      {
        q: '[Math] Solve: 4x − 9 = 2x + 7',
        opts: ['x = 7', 'x = 8', 'x = −1', 'x = 6'],
        answer: 1,
        explanation: '4x − 2x = 7 + 9 → 2x = 16 → x = 8.'
      },
      {
        q: '[Reading] The word "ephemeral" most nearly means:',
        opts: ['long-lasting', 'short-lived', 'colorful', 'complex'],
        answer: 1,
        explanation: '"Ephemeral" means lasting a very short time.'
      },
      {
        q: '[Math] What is 15% of 240?',
        opts: ['24', '30', '36', '48'],
        answer: 2,
        explanation: '0.15 × 240 = 36.'
      },
      {
        q: '[Grammar] Which is correct? "Between you and ___"',
        opts: ['I', 'me', 'myself', 'mine'],
        answer: 1,
        explanation: '"Between" is a preposition; use the object pronoun "me", not the subject pronoun "I".'
      }
    ]
  }
};

let currentSet = null;
let currentQuestion = 0;
let score = 0;
let answered = false;

function startPractice(setId) {
  const user = typeof getUser === 'function' ? getUser() : null;
  if (!user) {
    const modal = document.getElementById('loginPromptModal');
    if (modal) modal.classList.remove('hidden');
    else window.location.href = 'login.html';
    return;
  }

  const set = PRACTICE_SETS[setId];
  if (!set) return;

  currentSet = set;
  currentQuestion = 0;
  score = 0;
  answered = false;

  const modal = document.getElementById('practiceModal');
  if (modal) {
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    renderQuestion();
  }
}

function renderQuestion() {
  const content = document.getElementById('practiceContent');
  if (!content || !currentSet) return;

  const q = currentSet.questions[currentQuestion];
  const total = currentSet.questions.length;
  const progress = ((currentQuestion + 1) / total) * 100;

  content.innerHTML =
    '<div class="quiz-header">' +
      '<h3>' + escapeHtml(currentSet.title) + '</h3>' +
      '<p style="color:var(--text-secondary);font-size:0.85rem;">Question ' + (currentQuestion + 1) + ' of ' + total + '</p>' +
      '<div class="quiz-progress"><div class="quiz-progress-bar" style="width:' + progress + '%"></div></div>' +
    '</div>' +
    '<div class="quiz-question">' + escapeHtml(q.q) + '</div>' +
    '<div class="quiz-options">' +
      q.opts.map(function (opt, i) {
        return '<button class="quiz-option" id="opt_' + i + '" onclick="selectOption(' + i + ')">' +
          String.fromCharCode(65 + i) + '. ' + escapeHtml(opt) +
        '</button>';
      }).join('') +
    '</div>' +
    '<div class="quiz-feedback hidden" id="quizFeedback"></div>' +
    '<div class="quiz-nav hidden" id="quizNav">' +
      '<button class="btn btn-outline btn-sm" onclick="closePractice()">Quit</button>' +
      (currentQuestion + 1 < currentSet.questions.length
        ? '<button class="btn btn-primary btn-sm" onclick="nextQuestion()">Next Question</button>'
        : '<button class="btn btn-primary btn-sm" onclick="showResults()">See Results</button>'
      ) +
    '</div>';
}

function selectOption(idx) {
  if (answered) return;
  answered = true;

  const q = currentSet.questions[currentQuestion];
  const opts = document.querySelectorAll('.quiz-option');
  opts.forEach(function (btn) { btn.disabled = true; });

  const feedback = document.getElementById('quizFeedback');
  const nav = document.getElementById('quizNav');

  if (idx === q.answer) {
    score++;
    opts[idx].classList.add('correct');
    if (feedback) {
      feedback.textContent = '✓ Correct! ' + q.explanation;
      feedback.className = 'quiz-feedback correct-fb';
      feedback.classList.remove('hidden');
    }
  } else {
    opts[idx].classList.add('wrong');
    opts[q.answer].classList.add('correct');
    if (feedback) {
      feedback.textContent = '✗ Incorrect. ' + q.explanation;
      feedback.className = 'quiz-feedback wrong-fb';
      feedback.classList.remove('hidden');
    }
  }

  if (nav) nav.classList.remove('hidden');
}

function nextQuestion() {
  currentQuestion++;
  answered = false;

  if (currentQuestion < currentSet.questions.length) {
    renderQuestion();
  } else {
    showResults();
  }
}

function showResults() {
  const content = document.getElementById('practiceContent');
  if (!content) return;
  const pct = Math.round((score / currentSet.questions.length) * 100);
  const msg = pct >= 80 ? 'Excellent work! 🎉' : pct >= 60 ? 'Good effort! Keep practicing.' : 'Keep studying — you\'ve got this!';

  content.innerHTML =
    '<div class="quiz-results">' +
      '<h3>' + escapeHtml(currentSet.title) + ' — Results</h3>' +
      '<div class="score-big">' + score + '/' + currentSet.questions.length + '</div>' +
      '<p style="font-size:1.1rem;color:var(--text);margin:8px 0 4px;">' + pct + '% Correct</p>' +
      '<p style="color:var(--text-secondary);">' + msg + '</p>' +
      '<div style="display:flex;gap:12px;justify-content:center;margin-top:24px;">' +
        '<button class="btn btn-outline" onclick="closePractice()">Close</button>' +
        '<button class="btn btn-primary" onclick="restartPractice()">Try Again</button>' +
      '</div>' +
    '</div>';

  // Log stats
  const user = typeof getUser === 'function' ? getUser() : null;
  if (user) {
    try {
      const stats = JSON.parse(localStorage.getItem('sat_stats_' + user.uid) || '{}');
      stats.questionsAnswered = (stats.questionsAnswered || 0) + currentSet.questions.length;
      localStorage.setItem('sat_stats_' + user.uid, JSON.stringify(stats));
    } catch (e) {}
  }
}

function restartPractice() {
  currentQuestion = 0;
  score = 0;
  answered = false;
  renderQuestion();
}

function closePractice() {
  const modal = document.getElementById('practiceModal');
  if (modal) modal.classList.add('hidden');
  document.body.style.overflow = '';
  currentSet = null;
}

// Close on overlay click
document.addEventListener('DOMContentLoaded', function () {
  const overlay = document.getElementById('practiceModal');
  if (overlay) {
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) closePractice();
    });
  }
});

function escapeHtml(str) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}
