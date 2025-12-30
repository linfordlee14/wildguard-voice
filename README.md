# WildGuard Voice 🦏

**AI-powered voice assistant for wildlife conservation rangers in Africa.**

[![Live Demo](https://img.shields.io/badge/Live_Demo-Vercel-emerald?style=for-the-badge)](https://wildguard-voice.vercel.app)
[![GitHub](https://img.shields.io/badge/GitHub-Open_Source-black?style=for-the-badge)](https://github.com/linfordlee14/wildguard-voice)
[![ElevenLabs](https://img.shields.io/badge/ElevenLabs-Voice_AI-orange?style=for-the-badge)](https://elevenlabs.io)
[![Firebase](https://img.shields.io/badge/Firebase-Realtime_DB-orange?style=for-the-badge)](https://firebase.google.com)

**Created by:** [Linford Musiyambodza](https://github.com/linfordlee14)  
*Founder & CEO, Linfy Tech Solutions | Building AI for African conservation*

---

## 🎯 The Problem

Wildlife rangers protecting endangered species like the **black rhino** spend hours filling out paperwork in the field—time that should be spent watching the bush. Traditional data collection tools add friction, create delays, and cost rangers valuable observation time.

**WildGuard Voice solves this:** Rangers speak naturally. AI listens. Data appears on a live map in seconds.

---

## ✨ What It Does

**WildGuard Voice** is a voice-first web app that lets field rangers report wildlife sightings by simply speaking into their phone. The system:

1. **Captures speech** via ElevenLabs Conversational AI Agent (real-time, low-latency)
2. **Extracts data** (species, count, location, time, observations) using an LLM
3. **Stores sightings** in Firebase Firestore with geohashing for efficient queries
4. **Visualizes on a live map** with Google Maps, showing markers, heatmaps, and threat zones
5. **Detects patterns** and alerts rangers to poaching threats based on clustering

**Example:**
```
Ranger speaks: "WildGuard, I've spotted three black rhinos with two calves 
near the southern fence at coordinates -24.10, 31.50 around 6 PM."

WildGuard responds: "Great! I've noted three rhinos with two young. 
Were they showing any signs of distress?"

Ranger: "No, they looked healthy and calm."

WildGuard: "Perfect. I've saved your report. This zone has high historical 
sighting density—good area to monitor."

[Instantly, the sighting appears on the ranger's map dashboard.]
```

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    WildGuard Voice Stack                     │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  Frontend Layer:                                              │
│  ├─ React 18 + TypeScript + Vite                             │
│  ├─ Tailwind CSS (dark mode, mobile-optimized)              │
│  └─ Google Maps JavaScript API (markers, heatmap, overlays)  │
│                                                               │
│  Voice & AI Layer:                                            │
│  ├─ ElevenLabs Agent (real-time voice + text)               │
│  ├─ Groq Llama 3.3 70B (fast LLM inference)                 │
│  └─ Species normalizer + coordinate parser                   │
│                                                               │
│  Backend & Data Layer:                                        │
│  ├─ Firebase Firestore (real-time sync)                     │
│  ├─ TurfJS (geospatial utilities, geohashing)               │
│  └─ Google Cloud (authentication, storage)                   │
│                                                               │
└─────────────────────────────────────────────────────────────┘
```

---

## 🎬 Key Features

### 🎤 Voice-First Interface
- **Natural conversation** – "I saw 3 rhinos" not "Species: Black Rhino, Count: 3"
- **Real-time voice** – ElevenLabs handles streaming audio in both directions
- **Hands-free** – Rangers never take their eyes off the field
- **Clarification** – The LLM asks smart follow-up questions when needed

### 📊 Intelligent Data Extraction
- **Automatic parsing** of species, count, location, time, observations
- **Species normalization** ("rhino" → "Black Rhino", "ele" → "African Elephant")
- **Flexible coordinates** – Decimal degrees, DMS notation, place names
- **Structured storage** – Every sighting tagged with geohash for efficient queries

### 🗺️ Live Visualization
- **Google Maps dashboard** with Kruger National Park as default center
- **Sighting markers** appear in real-time as rangers report
- **Heatmap overlay** showing wildlife density patterns
- **Threat zones** highlighted with geohash clustering

### ⚠️ Threat Detection & Alerts
- **Pattern recognition** – Flags clusters of snares, poaching evidence, suspicious activity
- **Custom thresholds** – Configurable alert severity levels
- **Historical context** – Learns high-risk zones over time
- **Action recommendations** – Suggests patrol routes

### 📱 Mobile & Field-Ready
- **Responsive design** – Works on phone, tablet, laptop
- **Dark mode** – Reduces eye strain in bright sunlight
- **Offline queueing** – Sightings queue locally and sync when connectivity returns
- **Low bandwidth** – Optimized for spotty 4G in remote areas

---

## 🛠️ Tech Stack

### Core Frontend
- **React 18** – Component framework
- **TypeScript** – Type-safe development
- **Vite** – Lightning-fast build tool
- **Tailwind CSS** – Utility-first styling
- **Lucide React** – Icon library

### Voice & AI Services
- **ElevenLabs React SDK** – Real-time conversational AI with WebRTC
- **Groq API** – Fast LLM inference (Llama 3.3 70B or compatible)
- **TurfJS** – Geospatial operations (geohashing, clustering, bounds)

### Backend & Data
- **Firebase Firestore** – NoSQL real-time database
- **Firebase Auth** – User authentication
- **Google Maps API** – Mapping and visualization
- **Vercel** – Edge-optimized frontend hosting

### Development & Testing
- **Vitest** – Unit and integration tests
- **ESLint** – Code linting
- **Fast-check** – Property-based testing

---

## 🚀 Getting Started

### Prerequisites
```bash
Node.js 18+ and npm
API keys for: ElevenLabs, Groq, Firebase, Google Maps
```

### 1. Clone the Repository
```bash
git clone https://github.com/linfordlee14/wildguard-voice.git
cd wildguard-voice
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Set Up Environment Variables
```bash
cp .env.example .env
```

Open `.env` and fill in your API keys:

```env
# ElevenLabs Voice AI
VITE_ELEVENLABS_API_KEY=your_elevenlabs_api_key_here
VITE_ELEVENLABS_AGENT_ID=your_elevenlabs_agent_id_here

# Groq LLM
VITE_GROQ_API_KEY=your_groq_api_key_here

# Firebase Project
VITE_FIREBASE_API_KEY=your_firebase_api_key_here
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id_here
VITE_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id_here
VITE_FIREBASE_APP_ID=your_firebase_app_id_here

# Google Maps
VITE_GOOGLE_MAPS_API_KEY=your_google_maps_api_key_here

# Default Map Center (Kruger National Park)
VITE_DEFAULT_MAP_LAT=-24.0167
VITE_DEFAULT_MAP_LNG=31.4833
VITE_DEFAULT_MAP_ZOOM=10
```

### 4. Start Development Server
```bash
npm run dev
```

Open `http://localhost:5173` and start testing!

---

## 🔧 Available Scripts

| Command | Purpose |
|---------|---------|
| `npm run dev` | Start local dev server (port 5173) |
| `npm run build` | Build for production |
| `npm run preview` | Preview production build locally |
| `npm run test` | Run test suite |
| `npm run test:watch` | Run tests in watch mode |
| `npm run lint` | Lint and format code |

---

## 📦 Build & Deploy

### Production Build
```bash
npm run build
```

Output goes to `dist/` directory.

### Deploy to Vercel (Recommended)

**Option 1: CLI**
```bash
npm i -g vercel
vercel --prod
```

**Option 2: GitHub Integration**
1. Push code to GitHub
2. Connect repo to [Vercel Dashboard](https://vercel.com)
3. Add environment variables in Vercel Project Settings
4. Deploy happens automatically on every push

---

## 🧪 Testing

The project includes unit tests, integration tests, and property-based tests:

```bash
# Run all tests
npm run test

# Run in watch mode (for development)
npm run test:watch

# Run specific test file
npm run test src/services/threatAnalyzer.test.ts
```

**Note:** Some integration tests are marked as work-in-progress and are excluded from the production build. Core functionality is fully tested.

---

## 📋 Environment Variables Reference

| Variable | Example | Description |
|----------|---------|-------------|
| `VITE_ELEVENLABS_API_KEY` | `sk_...` | API key from ElevenLabs dashboard |
| `VITE_ELEVENLABS_AGENT_ID` | `agent_abc123...` | Agent ID for WildGuard voice AI |
| `VITE_GROQ_API_KEY` | `gsk_...` | API key from Groq console |
| `VITE_FIREBASE_API_KEY` | `AIzaSy...` | Firebase project API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | `myproject.firebaseapp.com` | Firebase auth domain |
| `VITE_FIREBASE_PROJECT_ID` | `myproject-id` | Firebase project ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | `myproject.appspot.com` | Cloud Storage bucket |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | `123456789` | Cloud Messaging sender ID |
| `VITE_FIREBASE_APP_ID` | `1:123:web:abc...` | Firebase app ID |
| `VITE_GOOGLE_MAPS_API_KEY` | `AIzaSy...` | Google Maps API key |
| `VITE_DEFAULT_MAP_LAT` | `-24.0167` | Default map center latitude |
| `VITE_DEFAULT_MAP_LNG` | `31.4833` | Default map center longitude |
| `VITE_DEFAULT_MAP_ZOOM` | `10` | Default map zoom level |

---

## 🎓 How to Get API Keys

### ElevenLabs
1. Go to [elevenlabs.io](https://elevenlabs.io)
2. Sign up and create account
3. Go to API Keys section → copy your API key
4. Create an Agent with conservation-focused system prompt
5. Copy the Agent ID

### Groq
1. Visit [console.groq.com](https://console.groq.com)
2. Sign up and create API key
3. Copy key to `.env`

### Firebase
1. Go to [Firebase Console](https://console.firebase.google.com)
2. Create new project
3. Enable Firestore Database (start in test mode)
4. Go to Project Settings → copy config values
5. Paste into `.env`

### Google Maps
1. Visit [Google Cloud Console](https://console.cloud.google.com)
2. Create new project
3. Enable Maps JavaScript API
4. Create API key (restrict to HTTP referrers for security)
5. Copy to `.env`

---

## 🐛 Troubleshooting

### "Cannot find module ElevenLabs"
```bash
npm install @elevenlabs/react-sdk
```

### Firestore not syncing
- Check that Firestore Database is created and in test mode
- Verify API keys in `.env` match Firebase project
- Check browser console for CORS errors

### Google Maps not rendering
- Ensure `VITE_GOOGLE_MAPS_API_KEY` is valid
- Check that Maps JavaScript API is enabled in Google Cloud
- Verify API key restrictions allow your domain

### Voice not working
- Check browser microphone permissions
- Ensure HTTPS in production (WebRTC requirement)
- Test ElevenLabs API key directly in browser console

---

## 📸 Project Media

**Live Demo:** [wildguard-voice.vercel.app](https://wildguard-voice.vercel.app)

**Demo Video:** [YouTube Link – Coming Soon]

**Screenshots:**
- Voice conversation interface
- Live map with sighting markers
- Heatmap visualization
- Threat alerts panel

---

## 🏆 Built For

**AI Accelerate Hackathon – ElevenLabs Challenge**  
**Submission Date:** December 31, 2025  
**Prize Pool:** $75,000

**Judging Criteria:**
- ✅ Technological Implementation (React + ElevenLabs + Firebase)
- ✅ Design (Tailwind + dark mode + mobile responsive)
- ✅ Potential Impact (Real-world conservation problem)
- ✅ Quality of Idea (Voice-first ranger tool for Africa)

---

## 💡 What's Next

- [ ] Offline sighting queueing (full offline-first architecture)
- [ ] Advanced threat prediction using historical patterns
- [ ] Multi-reserve deployments with per-park configuration
- [ ] Mobile app (React Native) for offline functionality
- [ ] Integration with existing ranger patrol systems
- [ ] Analytics dashboard for conservation managers
- [ ] Community feature for ranger-to-ranger alerts

---

## 🤝 Contributing

WildGuard Voice is open-source. Contributions are welcome!

1. Fork the repo
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📄 License

MIT License – see [LICENSE](LICENSE) file for details.

This means:
- ✅ Free to use commercially
- ✅ Can modify and distribute
- ✅ Must include license and copyright notice

---

## 🙏 Acknowledgments

- **ElevenLabs** for the amazing voice AI platform
- **Groq** for fast, affordable LLM inference
- **Firebase** for serverless backend infrastructure
- **Google Cloud** for Maps and cloud services
- **The conservation community** for the inspiration

---

## 📞 Contact

**Linford Musiyambodza**  
Founder & CEO, Linfy Tech Solutions

- **GitHub:** [@linfordlee14](https://github.com/linfordlee14)
- **LinkedIn:** [Linford Musiyambodza](https://linkedin.com/in/linfordlee14)
- **Portfolio:** [linfordlee14.github.io](https://linfordlee14.github.io)

---

## 🦏 Built for Wildlife. Designed for Rangers. Powered by AI.

**Let's protect the black rhino. One voice at a time.**
