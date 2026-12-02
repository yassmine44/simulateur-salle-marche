# SIX7 AI Learning Coach — F6.1

## Audit

The repository already has an Ollama integration in `BankingScenarioProposalService` for structured banking stress proposals. That class owns banking-specific prompts and validation, so this feature reuses its Ollama `/api/chat` provider convention and Spring `RestClient` stack without changing that feature. The Academy profile from F5.2 is present and derived from official mission attempts; its three competency scores are used only when evaluated.

`FormationService` returns published course/lesson data after resolving the authenticated account. The coach uses a separate read-only lesson context method that excludes quiz questions, choices, answers, and correction results. Quiz grading remains unchanged. Question-level post-quiz review is not currently persisted by Formation, so the coach can explain lesson concepts but cannot claim to know a particular corrected quiz error.

## Configuration

The feature is disabled by default. To enable it, configure these backend environment variables for an Ollama instance and a model that the operator has installed:

```text
APP_ACADEMY_AI_ENABLED=true
APP_ACADEMY_AI_OLLAMA_BASE_URL=http://127.0.0.1:11434
APP_ACADEMY_AI_OLLAMA_MODEL=<name shown by ollama list>
APP_ACADEMY_AI_CONNECT_TIMEOUT=2s
APP_ACADEMY_AI_READ_TIMEOUT=45s
```

No model name, API key, or provider secret is committed. The browser never calls the provider. The default base URL targets a local Ollama service; an operator may configure another trusted HTTP(S) Ollama endpoint. Remote services should be protected by network controls because this adapter does not add provider-specific credentials.

## API

Authenticated endpoint: `POST /api/academy/coach/chat`.

```json
{
  "lessonId": 12,
  "question": "Explique le drawdown avec un exemple.",
  "recentTurns": [{ "role": "user", "content": "Question précédente" }]
}
```

`lessonId` is optional. When present, the backend verifies that the user exists and that the lesson belongs to a published course, then loads its title, course title/level/category, and actual lesson content. No user ID, system prompt, quiz answers, or score can be supplied as authority by Angular. F5.2 competencies are resolved from the authenticated user's official history.

The response includes plain text, whether lesson/competency context was used, and an educational-use disclaimer. Provider exceptions and response bodies are not returned to the browser.

## Limits and guardrails

- Up to 1,000 characters per question, 8 recent turns of up to 800 characters each, 8 requests per authenticated account per minute, and 4 concurrent Ollama calls per application process.
- Course content is capped at 8,000 characters and model replies at 6,000 characters.
- Lesson content, question, and browser-supplied dialogue are escaped and labelled as untrusted data in the prompt. This is a prompt-injection mitigation, not a guarantee against model misuse.
- The model receives no quiz questions, options, answer keys, or submitted quiz corrections. It is instructed to offer hints, never personal investment advice, predictions, orders, or real-time prices.
- Chat history exists only in Angular memory for the open page. It is not persisted.
- Rate/concurrency limits are process-local; multi-instance deployments should add a shared limiter before increasing traffic.
