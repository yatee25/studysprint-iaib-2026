StudySprint — Smart Study Planner

A browser-based study planner that helps students organise their study sessions, monitor progress, and make better revision decisions.

🔗 Live Application: https://studysprint-iaib-2026.onrender.com

About the Project

StudySprint was developed for the IAIB 2026 competition in response to a common student problem: not knowing where study time goes, which subjects receive insufficient attention, and which subjects need more revision.

StudySprint turns study records into useful insights through an interactive dashboard, progress tracking, and smart alerts.

Features

1. Study Session Tracking

Record study dates, subjects, study durations, and confidence levels.

Validate entries before saving.

2. Study History Management

View saved study sessions.

Edit and delete existing records.

Keep records organised by date.

3. Dashboard and Analytics

Track total study hours over the last seven days.

Visualise study time across subjects.

Identify subjects with lower recorded confidence.

Monitor progress towards weekly study goals.

4. Search and Filtering

Find study records using available filters.

5. Weekly Goals

Set a weekly study target.

Track progress towards the target.

6. Smart Alerts

Receive useful reminders based on study activity and progress.

Identify subjects that have not received sufficient attention.

7. AI-Powered Study Assistance

AI-assisted study support and document-related features.

Technology Stack

React

TypeScript

Vite

Node.js

Express

Google Gemini API

Recharts

Motion

PDF.js

Mammoth

Data and Storage

Study records are stored in the browser using local storage. This allows records to remain available when the application is reopened in the same browser.

AI-powered features use a server-side API and require the appropriate Gemini API configuration.

Running the Project Locally

Prerequisites

Node.js

Bun

A Gemini API key for AI features

Installation

Clone the repository:

git clone https://github.com/yatee25/studysprint-iaib-2026.git

Navigate into the project:

cd studysprint-iaib-2026

Install dependencies:

bun install

Configure the GEMINI_API_KEY environment variable on the server if you want to use AI features.

Start the application:

bun run dev

Deployment

The application is deployed using Render.

Live URL: https://studysprint-iaib-2026.onrender.com

Competition

Developed as a submission for the IAIB 2026 competition.

Acknowledgements

This project uses open-source libraries and AI-assisted development tools. Their use should be acknowledged in accordance with the competition requirements.
