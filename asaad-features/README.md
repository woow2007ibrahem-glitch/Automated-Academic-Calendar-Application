# My addition to myCalendar

**Asaad Alful (4413223)**, team UxDeVo, AI 418

This folder holds the three features I added. No file outside this folder was changed.

**AI help:** Claude (an AI assistant by Anthropic) helped me: it wrote the code for these features and uploaded the files.

**Try it:** https://woow2007ibrahem-glitch.github.io/Automated-Academic-Calendar-Application/asaad-features/

## 1. Study plan
The student ticks studied chapters and sees progress, what to study today and a review day.

## 2. Add to phone calendar
Exams are downloaded as a calendar file with the chosen reminders. The app warns if an exam changes afterwards.

## 3. Exam date poll
The instructor proposes dates, students vote, and the instructor decides.

## How to see them
1. Open the link above and sign in as **Student**: College of Computer and Cyber Sciences, Artificial Intelligence, Year 1, First semester.
2. Vote in the **date poll**, tick a chapter, and open the Calculus midterm to add it to your calendar.
3. Sign out, sign in as **Instructor**, and manage the poll.

## What is in this folder
| File | What it is |
|---|---|
| `features.js`, `features.css` | The new features |
| `index.html` | A copy of the team's app so the features can run. It links the two new files and reads the fonts from the main folder |

## HCI choices
- Same colours, cards, confirm sheet and Undo as the team's app.
- Poll results stay hidden until the student votes, to avoid bias.
- Poll dates in the past, on Friday or Saturday, or repeated are refused.
- The study plan says it is only an even split of chapters.

## Limits
Prototype only: no server, sample votes in the first poll, and votes are lost on reload. Not yet tested with users.
