# AI Chatbot Ollama - Claude Code Instructions

## Project Overview
AI Chatbot application built with Next.js 15, TypeScript, and Ollama for local AI processing. Features include multimodal chat, SQLite persistence, real-time streaming, and privacy-focused design.

## Task Master AI Instructions
**Import Task Master's development workflow commands and guidelines, treat as if import is in the main CLAUDE.md file.**
@./.taskmaster/CLAUDE.md

## Current Project Status

### ✅ Completed Tasks
- **Task 1**: Project Setup & Configuration (DONE)
  - Next.js 15 with TypeScript initialized
  - TailwindCSS and Shadcn/ui configured
  - ESLint, Prettier, and development scripts setup
  - Organized project folder structure created
  - Package.json with all required dependencies

### 🚧 Next Tasks (From System Design)
- **Task 2**: Database Design & Implementation - SQLite schema and data layer
- **Task 3**: Ollama API Integration - AI model communication and streaming
- **Task 4**: API Routes Implementation - Next.js backend endpoints
- **Task 5**: Core UI Components - React components with Shadcn/ui

## Project Structure

```
ai-chatbot/
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── api/               # API routes
│   │   │   └── health/        # Health check endpoint ✅
│   │   │   ├── chat/          # Chat endpoints (TODO)
│   │   │   ├── models/        # Model management (TODO)
│   │   │   ├── sessions/      # Session management (TODO)
│   │   │   ├── images/        # Image upload (TODO)
│   │   │   └── metrics/       # Performance metrics (TODO)
│   │   ├── globals.css        # TailwindCSS with design system ✅
│   │   ├── layout.tsx         # Root layout with metadata ✅
│   │   └── page.tsx           # Welcome page ✅
│   ├── components/            # React components
│   │   ├── ui/               # Shadcn/ui components (TODO)
│   │   ├── chat/             # Chat-specific components (TODO)
│   │   └── layout/           # Layout components (TODO)
│   ├── lib/                  # Utility functions ✅
│   │   └── utils.ts          # Helper functions, validators
│   ├── services/             # Business logic (TODO)
│   │   ├── chat.ts           # Chat service
│   │   ├── database.ts       # Database operations
│   │   ├── ollama.ts         # Ollama API client
│   │   └── session.ts        # Session management
│   └── types/                # TypeScript definitions ✅
│       └── index.ts          # Complete type definitions
├── .taskmaster/              # Task Master AI configuration ✅
├── docs/                     # Documentation ✅
│   └── PRD.md               # Product Requirements Document
├── Configuration Files       # ✅ All configured
│   ├── package.json          # Dependencies and scripts
│   ├── tsconfig.json         # TypeScript configuration  
│   ├── tailwind.config.js    # TailwindCSS setup
│   ├── next.config.js        # Next.js configuration
│   ├── .eslintrc.json        # ESLint rules
│   ├── .prettierrc           # Prettier configuration
│   └── postcss.config.js     # PostCSS for TailwindCSS
├── SYSTEM_DESIGN.md          # Complete system architecture ✅
├── README.md                 # Setup and usage guide ✅
├── .env.local.example        # Environment variables template ✅
└── .gitignore               # Git ignore rules ✅
```

## Key Technologies & Dependencies

### Production Dependencies
- **next**: 15.1.6 (React framework)
- **react**: ^19.0.0 (UI library)
- **better-sqlite3**: ^11.8.0 (SQLite database)
- **@radix-ui/react-***: UI component primitives
- **tailwind-merge**: CSS utility merging
- **lucide-react**: Icon library
- **clsx**: Conditional CSS classes
- **uuid**: UUID generation

### Development Dependencies
- **typescript**: ^5.7.3 (Type safety)
- **tailwindcss**: ^3.4.0 (CSS framework)
- **eslint**: ^9.18.0 (Code linting)
- **prettier**: ^3.4.2 (Code formatting)
- **autoprefixer**: ^10.4.21 (CSS vendor prefixes)

## Development Workflow

### Available Scripts
- `npm run dev` - Start development server
- `npm run build` - Build for production (✅ verified working)
- `npm run start` - Start production server
- `npm run lint` - Run ESLint
- `npm run type-check` - Check TypeScript types (✅ verified working)

### Environment Setup
1. Copy `.env.local.example` to `.env.local`
2. Configure Ollama endpoint (default: http://localhost:11434)
3. Set database path and other preferences

## Architecture Notes

### Design Patterns
- **Clean Architecture**: Separation of concerns with services, types, and utilities
- **Component-Based**: Modular React components with TypeScript
- **API-First**: RESTful endpoints with proper error handling
- **Type Safety**: Complete TypeScript coverage for all data models

### Data Models (Implemented)
- `ChatSession`: Chat session management
- `Message`: Individual chat messages
- `OllamaModel`: AI model definitions
- `PerformanceMetrics`: System monitoring
- `UserPreferences`: User settings

### Security Features (Planned)
- Input validation and sanitization
- File upload security
- Rate limiting
- Security headers (partially implemented)

## Next Implementation Priority

1. **Database Layer** - SQLite schema and repositories
2. **Ollama Integration** - API client and streaming
3. **Chat API Routes** - Message handling and persistence
4. **Core UI Components** - Chat interface and model selector
5. **Real-time Features** - WebSocket/SSE for streaming

## Development Guidelines

### Code Style
- Use TypeScript strict mode
- Follow ESLint configuration
- Use Prettier for formatting
- Prefer functional components with hooks
- Use proper error handling

### Component Structure
- Place reusable components in `components/ui/`
- Feature-specific components in `components/[feature]/`
- Use TypeScript interfaces for all props
- Implement proper accessibility

### API Development
- Follow RESTful conventions
- Use proper HTTP status codes
- Implement input validation
- Add proper error handling
- Document all endpoints

### Testing Strategy
- Unit tests for utilities and services
- Component tests for UI components
- Integration tests for API routes
- E2E tests for critical user flows

This project is well-structured and ready for the next phase of implementation. The foundation supports all planned features from the PRD including multimodal chat, real-time streaming, and local privacy-focused processing.
