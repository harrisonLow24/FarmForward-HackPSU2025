# 🌱 FarmForward - Smart Agriculture Management

## Project Overview

FarmForward is an AI-powered agriculture management platform that helps farmers make data-driven decisions for optimal crop cultivation.

## Features

- **AI Crop Recommendations** - ML-powered crop suggestions based on environmental data
- **Plot Management** - Create and manage multiple farm plots
- **Environmental Monitoring** - Track temperature, humidity, pH, and rainfall
- **Firebase Integration** - Secure user authentication and data storage

## How to run this project

### Prerequisites
- Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

### Setup Instructions

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## Local Firebase helper

If you want to run the app quickly without environment variables, there's a helper file you can use for local development:

- `src/lib/firebase.local.ts` — contains a hard-coded Firebase config (development only).

Security note: this file contains credentials. Do not commit this file to a public repository. Prefer using environment variables (the project already supports `import.meta.env.VITE_FIREBASE_*` in `src/lib/firebase.ts`).
