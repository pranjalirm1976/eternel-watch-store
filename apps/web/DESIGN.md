# Design

One look for every page, set by the 3D scroll story on the homepage: dark, quiet, exact. It lives in
`src/app/globals.css` (tokens) and `src/components/ui/form.tsx` (buttons and fields). Use those
instead of new colours or sizes.

## Tokens

| Token         | Value        | Use                                                |
| ------------- | ------------ | -------------------------------------------------- |
| `ink`         | `#080A0D`    | Every background, the same as the 3D scene         |
| `ink-raised`  | `#0F1217`    | Summaries, cards, the cart drawer                  |
| `ivory`       | `#FFFFFF`    | Headings, prices (running text is at 80 to 88%)    |
| `mist`        | `#9AA0A6`    | Labels and secondary text                          |
| `gold`        | `#D4AF37`    | Main button, current page, focus, small lines only |
| `line`        | white at 10% | Dividers and card edges                            |
| `line-strong` | white at 24% | Fields and secondary buttons                       |
| `error`       | `#F58D85`    | Problems, sold out                                 |
| `success`     | `#8FC7A3`    | Done, in stock                                     |

## Type

- **Bodoni Moda** (`font-display`), weight 400: headings, watch names, the wordmark. `h1` to `h3` get
  it by themselves; do not add size or weight classes to them.
- **Manrope**: everything else, weights 400 and 500.
- `kicker`: the small gold capitals above a title. At most one on a page.

## Shape and space

- Square corners and 1px lines. No shadows or glows.
- `page`: the standard shop page, with the navbar's width and side margins.
- One gold button per view. Everything else is `secondary` or an underlined link.
- Buttons and fields are 44px high in the shop. The admin panel (`.admin`) is tighter.

## Demo Store line

`DemoNotice` is a thin line at the top of every page, including the inspector and Admin, while the
API runs with `DEMO_MODE=true`. Its height is `--notice`; the homepage and inspector are laid out
around it.
