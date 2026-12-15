---
'@kestack/connect-deploy': patch
---

Connect's deploy builds the Hub with the Web Platform's `app()`, and its Worker serves the Hub's files and App Shell from `env.ASSETS`. Staging and previews are on `kestack.dev`, and sign in through its Auth Worker.
