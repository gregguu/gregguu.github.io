# gregguu.github.io

The source for my portfolio, live at **[gregguu.github.io](https://gregguu.github.io)**.

I'm Gregory Guzman, a Computer Science student at John Abbott College. The site introduces me, links to my main projects and their repositories, and covers my business, [SystemBuddy](https://systembuddy.net/).

![Home page of the portfolio](assets/img/og-card.png)

## What's on the site

- **Home**: an introduction, a playable mini-game, my projects, SystemBuddy, and how I got into programming.
- **Project pages**: a case study for each project, with my role, the tech used, screenshots and a link to the code.
- **About**: background, skills, community work and interests.

The home page is a playfield. A ship flies over the page and fires on its own, and your projects are the big asteroids (`assets/js/field.js`). Move the mouse or press WASD to take over, or click an asteroid and the ship flies over, shoots it open and shows the project. Clicking through to another page plays a warp jump through a blue portal (`assets/js/warp.js`). Both respect the reduced-motion setting.

## How it's built

It's a [Jekyll](https://jekyllrb.com/) site. GitHub Pages builds it automatically on every push to `main`, with no theme gem; the layout and styles are my own.

| Path | What it holds |
| --- | --- |
| `_config.yml` | Site settings and the `projects` collection |
| `_projects/` | One Markdown file per project. Each becomes a page at `/projects/<name>/` |
| `_data/` | Editable content: profile and links, skills, the "How I got here" steps, and extras like hackathons |
| `_layouts/` | Page templates (`default`, `project`) |
| `_includes/` | Reusable pieces: header, footer, project row, mini-game |
| `assets/` | CSS, JavaScript, images and self-hosted fonts |

### Common edits

- **Add a project**: create `_projects/my-project.md` with the same front matter as the others (`title`, `order`, `summary`, `stack`, `repo`, `cover`...).
- **Add a pitch video**: set `video:` in a project's front matter to a YouTube video ID.
- **Add a hackathon or volunteer work**: add an entry in `_data/extras.yml`. Empty lists are hidden.
- **Change links**: edit `_data/profile.yml`.

## Run it locally

You need Ruby and Bundler.

```bash
bundle install
bundle exec jekyll serve
```

Then open `http://localhost:4000`.

## Credits

- Fonts: [Chakra Petch](https://github.com/m4rc1e/Chakra-Petch), [Atkinson Hyperlegible](https://www.brailleinstitute.org/freefont/) and the zero from [Public Sans](https://public-sans.digital.gov/), all under the SIL Open Font License (see `assets/fonts/`).
- Space Raider XD screenshots show art from [Starsector](https://fractalsoftworks.com/), used in that school project.
