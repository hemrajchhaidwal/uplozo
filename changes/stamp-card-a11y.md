# Name-and-date card: accessibility

- The card is now checked like every other card: axe (WCAG 2.1 A/AA) in English and Hindi, light and dark, plus its error state.
- "Add and fix" is never disabled. Pressing it with a missing name or date shows the reason next to the field (tied with aria-describedby, aria-invalid set), announces it, and moves focus there. A future date is refused the same way.
- The date hint ("read from the photo" / "enter it yourself") is read out with the date field; the card's explanation is its description.
- Focus starts in the first field that needs an answer; Escape means "Without name and date".
