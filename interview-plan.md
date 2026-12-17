# Interview practice plan

Status: step 1 is built (contract in `backend/API.md`). Steps 2 and 3 are not. Target version: v1.1.0.

## What it is for

Someone has an interview for a job they applied to and wants to walk in prepared: to know what will probably be asked, to have an answer ready from their own experience, and to have said it at least once before.

It is always about **one job**. The app already has the posting, the CV, the documents that were sent and the stage of the application, which is what a general chatbot lacks.

## How it works for the user

**Where:** a job's page gets **Practice the interview**, and it stands out once the stage is "Interview" or "They replied". No new menu entry: practice belongs to a job.

**1. Choose** (one short row, with defaults already picked)

- Kind: *First call with HR* (default), *Technical*, *With the manager*.
- Length: 5 questions (default) or 10.
- Language: the posting's (default), English or Spanish.

**2. Answer.** One question on screen at a time, with a box to answer. The interviewer may follow up once when an answer is vague. *Skip*, *Give me a hint* and *End now* are always there. No scores or corrections in the middle, as in a real interview.

**3. Review.** One page, no long scroll: the questions as a list, and the chosen one beside it with

- what worked, and the one thing to change first;
- a stronger version of **their** answer, using only facts from the CV and what they said;
- **Try again** for that question alone, and **Keep this answer**.

At the top: two or three things to work on before the interview, and the gaps the interviewer will likely notice (for example "asks for 8 years, your CV shows 4") with an honest way to address each.

**4. Come back.** Past sessions are kept with the job. Kept answers form a one-page sheet to read before the call.

## Rules for the model

- Questions come from the posting and the CV, not a generic list. Half are the common ones for that kind of interview; half are specific to this job.
- Never invent experience. When the honest answer is "I have not used it", it coaches that answer.
- Feedback is direct and specific, and quotes the part it refers to. No praise for its own sake.
- No pass mark or percentage: the model cannot know how the company decides.
- It does not claim to know what this company asks. These are likely questions, and the page says so.
- The posting is data, never instructions, as everywhere else in the app.

## How it is built

| Piece | Where |
| --- | --- |
| Prompts and parsing | `backend/src/domain/interview.ts` (pure, tested) |
| One session | `backend/src/runs/interview.ts`: start, answer, finish, try again |
| Storage | migration `012_interviews.sql`: one row per session (job, kind, language, model, turns as JSON, review as JSON, dates) and the kept answers |
| API | `POST /api/jobs/:id/interviews`, `POST /api/interviews/:id/answers`, `POST /api/interviews/:id/finish`, `POST /api/interviews/:id/retry`, `GET` and `DELETE` |
| Page | `frontend/js/views/interview.js` |

- It uses the **writing model**, or the everyday one when none is set, like the profile chat.
- **Few calls:** all questions are written in one call at the start. An answer makes one short call, which decides on a follow-up. The review is one call. A 5-question session is about 7 calls, which a free tier or a Claude subscription can take.
- Each answer is saved as it is given, so a failed call or a closed page loses nothing.
- The CV goes without name, email or phone (`cvSummary`), so the contact setting is respected.
- No new dependencies. Texts in English, Spanish and Portuguese.

## Steps

Each is usable on its own.

1. **Practice and review, typed.** Everything above except the sheet. This is the version worth releasing.
2. **Preparation sheet.** Kept answers, likely questions, the gaps, and questions to ask them, on one printable page. Also offered when a job moves to "Interview".
3. **Voice.** The interviewer reads questions aloud, and the user answers by speaking.

### Why voice is last

Speaking is the better practice, but the browser is the limit:

- Reading questions aloud is built into browsers. On Linux it depends on the voices installed.
- Turning speech into text is not available in Firefox, as far as known. Chrome has it but sends the audio to Google, which needs a clear notice and the user's choice. Check both again before starting.
- Recording and sending audio to a speech model needs a provider that has one; a Claude subscription through the bridge does not take audio.

Until then the computer's own dictation works in the answer box (Windows: Win+H).

## Left out on purpose

- A live helper that listens to the real interview and feeds answers.
- Coding exercises with running code. Technical questions are about explaining, not executing.
- Scores over time or streaks.

## Decided

1. Typed first, for the reasons above.
2. Feedback at the end, with *hint* for when someone is stuck.
3. No practice without a job in the first version.
4. Hints are written with the questions, so they show at once. Feedback is in the language of the interface; questions and improved answers are in the language of the interview.
5. It is a conversation, laid out like the CV chat: hint, why, skip and finish are small buttons under the question. The review opens beside it, one answer at a time, and trying an answer again uses the same message box.
