# GitHub Pages site

This folder is a static personal site. It calls the Hugging Face Space through
the browser-only Gradio JavaScript client; no Hugging Face token is stored in
the page.

## Publish it

1. Push this repository to GitHub.
2. Open **Settings → Pages** in the repository.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Choose your default branch and the `/docs` folder, then save.
5. Open the URL GitHub shows, usually `https://<username>.github.io/<repository>/`.

For a root personal site at `https://<username>.github.io/`, name the GitHub
repository `<username>.github.io` and choose the repository root instead. In
that case, move the contents of `docs/` to the root before publishing.

## Deploy the API change

The Space must contain the updated `hf_space/app.py` before the interactive
section can advance frames. Copy the contents of `hf_space/` into the Space
repository (or push that folder to the Space), wait for it to rebuild, and
verify:

```text
https://aaryann-smol-world-model.hf.space/gradio_api/info
```

The response should include a named `/next_frame` endpoint with inputs for
`Current frame` and `Action`.
