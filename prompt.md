# Dashboard Build Prompts

This file records the user prompts that drove the dashboard setup, fixes, and build-out.

## 1. Run And Access The App

> how can run the app and access the dashboard

## 2. Investigate Docker/Frontend RAM Spike

> every time i run this app with docker and the front end open, it seems to be spiking my ram usage from 7gb to borderline 23gb of ram. can you look into what could be causing this when i run the code.

## 3. Explain Turbopack Process Spawning

> why was turbo pack spawning so many processes

## 4. Confirm Next.js Installation Path

> how next js installed and initalised in thie project? via vite?

## 5. Log The Turbopack/RAM Gotcha

> create a gatcha.md and log this issue. note what happened and why it happened, then how you fixed it.

## 6. Identify Remaining Dashboard Work

> what steps do we have left to build out the dashboard with the existing features

## 7. Build Initial Dashboard Shell And Overview

> lets go ahead and build out the dashboard shell, add the date range endpoint, then implement /overview with the current metrics.

## 8. Polish Overview UI Styling

Prompt included a screenshot of the KPI cards.

> lets make some changes to the UI: the elements are too opaque. adjust the opacity of the cards to make it less opaque and more readable. Use the ux-ux-pro-max skill for a guideline. dont use anti patterns. remove the green gradient from the background as it adds distraction. look at [Image #1] what are the 0% in the corner? why is the symbol in the middle of the card? either remove it or add it somewhere. please refer to the design guide in the ui ux pro max skill. use only 1 type of font. polish the ui styling  please. use playwright to help you see the changes and adjust if neccessary

## 9. Fix Overview Chart Layout Issues

Prompt included screenshots of `Selected Day Hit Mix`, `Token Usage`, `Request Volume`, and `Cache Hit Rate`.

> I've also noted a few other issues i've found: [Image #1] shows an issue where the hit and miss are taking too much room in the card and it is basically a card in a card. fix this by resizing it and updating the card to match th rest of the style. [Image #2] has no lables on the y-axis. this might be intentional but i am unsure. [Image #3] THis image shows the x axis labling and it is too cramped. find a solution to fix this issue. use the ui-ux-pro-max skill as a guideline, use the playwright cli or mcp to check the changes and ensure they follow the guidelines.

## 10. Explain Empty-State Chart Scaling

> can you tell me why the token usage request volume only goes up to 4? does it automatically scale up?

## 11. Update Gotcha With Chart Guidelines

> given these fixes update the gatcha that we ensure that these issues are not repeated in the future. keep in mind for this, write it so that it is firstly specific to the issue with the chart then write the guidlines for future charts made.

## 12. Ask For Next Tasks

> what are the next tasks?

## 13. Build Remaining Dashboard Pages

> go ahead with these tasks. follow the ui-ux-pro-max skill for the design implementations for these. Look at gatcha.md to what not to do and some guidlines for graphs. use the exact same styling as the overview page. maintain consistency throught the dashboard.

## 14. Ask For Remaining Work

> tell me what other tasks that we have left

