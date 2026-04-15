# Sales Script Voice Trainer

Voice-first mobile web app for drilling real estate scripts and objection handling.

## What this app does

- Starts every session with the opener flow.
- Uses voice conversation after pressing **Call Prospect**.
- Drills the three objections:
  - "I'm not selling anymore."
  - "I am going to hire the same agent, and I'm just going to wait until later in the year to sell."
  - "I'm just going to wait until later in the year to sell."
- Accepts **"I don't know"** to trigger model answers.
- Scores:
  - Script match
  - Pronunciation proxy
  - Tone and pace
  - Word emphasis

The handlers are derived from the uploaded `Jackie Kravitz - TLA 2.0 - Practice Scripts` PDF.

## Run locally

Because this app uses browser microphone + speech APIs, run it from a local web server:

```bash
python3 -m http.server 8080
```

Then open:

`http://localhost:8080`

Use a Chromium-based browser (mobile or desktop) for best speech recognition support.

## Voice commands during session

- "I don't know"
- "repeat that"
- "next objection"
- "end call"