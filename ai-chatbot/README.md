# AI Chatbot Ollama

A modern, privacy-focused AI chatbot application built with Next.js and powered by Ollama for local AI processing.

## Features

🤖 **Local AI Processing** - Chat with various AI models locally using Ollama  
🖼️ **Multimodal Support** - Upload and analyze images with vision models  
💾 **Chat History** - Persistent chat sessions stored locally in SQLite  
🎨 **Modern UI** - Beautiful, responsive interface with dark/light themes  
🔒 **Privacy-First** - All data stays on your machine, no cloud dependencies  
⚡ **Real-time Streaming** - Live AI response streaming for better UX  

## Tech Stack

- **Framework**: Next.js 15 with App Router
- **Language**: TypeScript
- **Styling**: TailwindCSS + Shadcn/ui
- **Database**: SQLite with better-sqlite3
- **AI Integration**: Ollama API
- **Icons**: Lucide React

## Prerequisites

Before getting started, make sure you have:

- **Node.js** 18+ installed
- **Ollama** installed and running locally
- At least one AI model downloaded in Ollama

### Installing Ollama

Visit [ollama.ai](https://ollama.ai) and follow the installation instructions for your platform.

After installation, download a model:
```bash
# Download a recommended model
ollama pull llama3.2

# For multimodal capabilities, also download:
ollama pull llava
```

## Getting Started

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd ai-chatbot
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Setup environment variables**
   ```bash
   cp .env.local.example .env.local
   # Edit .env.local with your configuration
   ```

4. **Start the development server**
   ```bash
   npm run dev
   ```

5. **Open your browser**
   Navigate to [http://localhost:3000](http://localhost:3000)

## Project Structure

```
src/
├── app/                    # Next.js App Router
│   ├── api/               # API routes
│   │   ├── chat/         # Chat endpoints
│   │   ├── models/       # Model management
│   │   ├── sessions/     # Session management
│   │   └── health/       # Health check
│   ├── globals.css       # Global styles
│   ├── layout.tsx        # Root layout
│   └── page.tsx          # Home page
├── components/            # React components
│   ├── ui/               # Shadcn/ui components
│   ├── chat/             # Chat-specific components
│   └── layout/           # Layout components
├── lib/                  # Utility functions
├── services/             # Business logic
└── types/                # TypeScript type definitions
```

## Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm start` - Start production server
- `npm run lint` - Run ESLint
- `npm run type-check` - Check TypeScript types

## Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `OLLAMA_HOST` | Ollama API endpoint | `http://localhost:11434` |
| `DATABASE_PATH` | SQLite database file path | `./data/chatbot.db` |
| `NEXT_PUBLIC_MAX_FILE_SIZE` | Maximum upload file size (bytes) | `10485760` (10MB) |

### Ollama Models

The application works with any Ollama model. Popular choices:

- **Text-only models**: `llama3.2`, `mistral`, `codellama`
- **Multimodal models**: `llava`, `bakllava` (support images)

List available models:
```bash
ollama list
```

## Usage

1. **Start a conversation**: Type your message and press Enter
2. **Upload images**: Drag and drop images or click the upload button (requires multimodal model)
3. **Switch models**: Use the model selector to change AI models
4. **View history**: Browse previous conversations in the sidebar
5. **Export chats**: Export conversations in JSON, Markdown, or text formats

## Development

### Adding New Features

1. **API Routes**: Add new endpoints in `src/app/api/`
2. **Components**: Create reusable components in `src/components/`
3. **Services**: Add business logic in `src/services/`
4. **Types**: Define interfaces in `src/types/`

### Database Schema

The application uses SQLite with the following main tables:
- `sessions` - Chat sessions
- `messages` - Individual messages
- `model_configs` - Model configurations
- `preferences` - User preferences

## Troubleshooting

### Common Issues

**Ollama not connecting:**
- Ensure Ollama is running: `ollama serve`
- Check the `OLLAMA_HOST` environment variable
- Verify firewall settings

**Build errors:**
- Clear `.next` folder: `rm -rf .next`
- Reinstall dependencies: `rm -rf node_modules package-lock.json && npm install`

**Database issues:**
- Check file permissions in the data directory
- Ensure SQLite is properly installed

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This project is open source and available under the [MIT License](LICENSE).

## Acknowledgments

- [Ollama](https://ollama.ai) for local AI capabilities
- [Shadcn/ui](https://ui.shadcn.com) for beautiful UI components
- [Next.js](https://nextjs.org) team for the amazing framework