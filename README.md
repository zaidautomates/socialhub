# SocialHub - Mini Social Media Platform
 
A beautiful, modern mini social media platform built with Express.js and SQLite.
 
## Features
 
### User Features
- **User Authentication**: Register, login, and logout with secure password hashing
- **User Profiles**: Custom avatars, bios, and profile stats
- **Post Creation**: Share text posts (up to 1000 characters)
- **Feed**: View posts from followed users
- **Explore**: Discover all public posts
- **Like System**: Like/unlike posts with real-time counter
- **Comments**: Add and delete comments on posts
- **Follow System**: Follow/unfollow users
- **Search**: Find users by username
 
### UI/UX Features
- Modern, clean design with smooth animations
- Glassmorphism effects on navigation
- Responsive layout (desktop, tablet, mobile)
- Toast notifications for user feedback
- Skeleton loading states
- Mobile-optimized bottom navigation
 
## Tech Stack
 
- **Backend**: Express.js (Node.js)
- **Database**: SQLite (better-sqlite3)
- **Authentication**: Express sessions with bcrypt password hashing
- **Frontend**: Vanilla JavaScript with modular architecture
- **Styling**: Custom CSS with CSS variables, flexbox, and grid
- **Icons**: Lucide (inline SVG)
 
## Project Structure
 
```
social-media-platform/
├── server.js              # Express server & API routes
├── database.js            # SQLite database & queries
├── package.json
├── README.md
└── public/
    ├── index.html         # Main SPA entry
    ├── css/
    │   ├── main.css       # Global styles & variables
    │   ├── components.css # Component-specific styles
    │   └── responsive.css # Mobile & responsive styles
    └── js/
        ├── api.js         # API helper functions
        ├── auth.js        # Authentication module
        ├── feed.js        # Feed & post interactions
        ├── profile.js     # Profile page logic
        └── app.js         # Main app initialization
```
 
## Quick Start
 
### Prerequisites
- Node.js (v14 or higher)
- npm
 
### Installation
 
1. **Install dependencies**:
   ```bash
   npm install
   ```
 
2. **Start the server**:
   ```bash
   npm start
   ```
 
   Or for development with auto-reload:
   ```bash
   npm run dev
   ```
 
3. **Open your browser**:
   Navigate to `http://localhost:3000`
 
## Database Schema
 
### Tables
- **users**: id, username, email, password_hash, bio, avatar_url, created_at
- **posts**: id, user_id, content, created_at
- **comments**: id, post_id, user_id, content, created_at
- **likes**: id, post_id, user_id, created_at
- **follows**: id, follower_id, following_id, created_at
 
## API Endpoints
 
### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login
- `POST /api/auth/logout` - Logout
- `GET /api/auth/me` - Get current user
 
### Users
- `GET /api/users/:username` - Get user profile
- `PATCH /api/users/profile` - Update profile (with avatar upload)
- `GET /api/users/search?q=query` - Search users
 
### Posts
- `POST /api/posts` - Create post
- `GET /api/posts/feed` - Get feed (followed users + own posts)
- `GET /api/posts/explore` - Get all posts
- `GET /api/users/:userId/posts` - Get user's posts
- `DELETE /api/posts/:id` - Delete own post
 
### Comments
- `GET /api/posts/:postId/comments` - Get comments
- `POST /api/posts/:postId/comments` - Add comment
- `DELETE /api/comments/:id` - Delete comment
 
### Social
- `POST /api/posts/:postId/like` - Toggle like
- `POST /api/users/:userId/follow` - Toggle follow
 
## Screenshots
 
The app features:
- Beautiful auth modal with tabbed login/register
- Clean feed with post creation card
- Glassmorphism sidebar navigation
- User profiles with stats
- Interactive posts with likes and comments
 
## Security Notes
 
- Passwords are hashed with bcrypt
- Session-based authentication
- CSRF protection recommended for production
- Input validation on all endpoints
- SQL injection protection via parameterized queries
 
## Development
 
### Environment Variables (for production)
```
PORT=3000
SESSION_SECRET=your-secret-key-here
NODE_ENV=production
```
 
### Future Enhancements
- Image uploads for posts
- Real-time notifications with WebSockets
- Direct messaging
- Post editing
- Hashtags and mentions
- Infinite scroll pagination
 
## License
 
MIT License - feel free to use this project for learning or building your own social platform!
 
---
 
Built with ❤️ for the Code Alpha Internship 2026
