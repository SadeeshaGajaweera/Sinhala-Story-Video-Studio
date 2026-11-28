# Sinhala Story Video Studio (සිංහල කතා වීඩියෝ මැදිරිය) 🎬🎙️

> **Full Story Continuous Vertical Scrolling Video Studio & Expressive Voice Synthesis for Sinhala Narratives**

A complete web application designed for YouTube storytellers, audiobook creators, and content producers. Transform Sinhala stories into professional, continuous vertically scrolling storytelling videos synchronized with spoken narration—featuring customizable text boxes, background video integration, and broadcast-grade MP4 export.

---

## ✨ Key Features

### 📜 1. Full Story Continuous Vertical Scroller (Not Subtitles)
- **Continuous Multi-Paragraph Roll**: The entire Sinhala story is laid out as one single vertical document plate in original narrative sequence—never isolated one-sentence subtitle cards.
- **Speech Timestamp Synchronization**: Automatically aligns each paragraph's vertical scroll position with spoken narration using speech duration and silence pause detection (`silencedetect`).
- **Fritsch-Carlson Monotonic PCHIP Spline**: Mathematical spline interpolation guarantees smooth, non-decreasing upward movement ($\frac{dS}{dt} \ge 0$) with zero sudden jumps, teleports, or jitter.
- **Start & Finish Positions**: The entire story starts below the video frame and finishes only after the final paragraph has scrolled past the top.

### 🎥 2. Background Video Synchronization
- **Custom Background Video Upload**: Upload `.mp4`, `.webm`, or `.mov` files to play continuously behind the scrolling text.
- **Automatic Playback Synchronization**: Video loops and plays in frame-accurate sync with narration audio during both preview and MP4 export.
- **Background Video Dimming**: Adjustable overlay tint slider (0% to 85%) ensures high-contrast readability over any video background.

### 📦 3. Flexible Text Box Positioning
- **Placement Presets**: 1-click presets for **Left Side**, **Center**, **Right Side**, and **Wide Box**.
- **Manual Precision Controls**:
  - **Horizontal Position (X %)**: Position the text box anywhere from 15% to 85% across the frame.
  - **Text Box Width (%)**: Adjust width from 35% to 92% of the video canvas.
  - **Text Alignment**: Left, Center, Right, or Justified.
  - **Glassmorphism Backdrop Column**: Semi-transparent dark scrim behind text for maximum legibility over dynamic video backgrounds.

### 🔤 4. Authentic Sinhala Typography
- **Google Sinhala Fonts**: `Noto Sans Sinhala` (Crisp modern), `Noto Serif Sinhala` (Literary novel), `Abhaya Libre` (Traditional classic), and Windows native `Nirmala UI`.
- **Customizable Styling**: Font size (26px–56px), line spacing multiplier (1.4x–2.5x), paragraph gap (24px–72px), text color, and active paragraph golden glow.
- **Multiple Aspect Ratios**: 16:9 Landscape (1920×1080 YouTube), 9:16 Portrait (1080×1920 Shorts / Reels / TikTok), and 1:1 Square.

### 🎙️ 5. Expressive Voice TTS Studio
- **Multi-Speaker Dialogue Switching**: Narrator and character voice switching powered by Gemini AI and ElevenLabs Multilingual v2.
- **Automatic Speech Pause Alignment**: Detects natural breath pauses and aligns story paragraphs with one click.

### 🚀 6. Frame-Accurate MP4 Video Export
- Generates pristine 60 FPS H.264 MP4 with AAC audio that exactly matches the live canvas preview frame-by-frame.

---

## 🛠️ Tech Stack

- **Frontend**: React 18, Vite, Tailwind CSS, Lucide Icons, HTML5 Canvas 2D, Web Audio API
- **Backend**: Node.js, Express, Multer
- **Media Engine**: FFmpeg (libx264, AAC, silencedetect, ffprobe)
- **AI & Speech**: Google Gemini AI (Story Director), ElevenLabs Multilingual v2

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** (v18+ or v20+)
- **FFmpeg** (installed and added to system PATH)

### Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/SadeeshaGajaweera/Sinhala-Story-Video-Studio.git
   cd Sinhala-Story-Video-Studio
   ```

2. **Install dependencies:**
   ```bash
   npm install
   cd client && npm install && cd ..
   ```

3. **Configure Environment Variables:**
   Create a `.env` file in the root directory (refer to `.env.example`):
   ```env
   PORT=3000
   GEMINI_API_KEY=your_gemini_api_key_here
   ELEVENLABS_API_KEY=your_elevenlabs_api_key_here
   ```

4. **Build the client:**
   ```bash
   npm run build:client
   ```

5. **Start the application:**
   ```bash
   npm start
   ```
   Open your browser and navigate to: **http://localhost:3000**

---

## 📂 Project Structure

```
Sinhala-Story-Video-Studio/
├── client/
│   ├── public/
│   │   └── fonts/             # Noto Sans, Noto Serif, Abhaya Libre fonts
│   ├── src/
│   │   ├── components/
│   │   │   ├── StoryVideoScroller.jsx  # Main Vertical Scrolling Studio V2
│   │   │   ├── Navbar.jsx              # Mode Switcher (Scroller vs TTS)
│   │   │   ├── StoryInput.jsx          # Sinhala Text Input & Samples
│   │   │   ├── AudioSettings.jsx       # Voice & Emotion Parameters
│   │   │   ├── SegmentTable.jsx        # Story Dialogue Segmentation
│   │   │   └── AudioPlayer.jsx         # Master Narration Player
│   │   └── utils/
│   │       ├── storyScrollerEngine.js  # Monotonic Spline & Canvas Renderer
│   │       ├── speechSyncUtils.js      # Speech Detection & Timestamp Alignment
│   │       └── videoExporter.js       # 60 FPS MP4 Muxer & Video Recorder
├── server/
│   ├── fonts/                 # Embedded TTF font files
│   ├── services/
│   │   ├── geminiAnalyzer.js  # Gemini AI Story Emotion Parser
│   │   ├── ttsService.js      # ElevenLabs TTS Synthesis
│   │   ├── audioMerger.js     # Audio Concat & Stitching
│   │   └── videoService.js    # FFmpeg Transcoding & Silence Detection
│   └── index.js               # Express API & Static Server
├── start-studio.bat           # 1-Click Windows Launcher
└── README.md
```

---

## 📄 License

MIT License © 2026 Sadeesha Gajaweera
