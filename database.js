const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcryptjs');

const dbPath = path.join(__dirname, 'social_media.db');
const db = new sqlite3.Database(dbPath);

const run = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) reject(err);
      else resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
};

const get = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
};

const all = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
};

const initDatabase = async () => {
  await run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    bio TEXT DEFAULT '',
    avatar_url TEXT DEFAULT '/uploads/default-avatar.svg',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await run(`CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    content TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`);

  await run(`CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    content TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`);

  await run(`CREATE TABLE IF NOT EXISTS likes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE(post_id, user_id)
  )`);

  await run(`CREATE TABLE IF NOT EXISTS follows (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    follower_id INTEGER NOT NULL,
    following_id INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (follower_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (following_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE(follower_id, following_id)
  )`);
};

initDatabase().catch(err => console.error('Database init error:', err));

const createUser = async (username, email, password) => {
  const hashedPassword = bcrypt.hashSync(password, 10);
  try {
    const result = await run('INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)', [username, email, hashedPassword]);
    return { success: true, userId: result.lastID };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

const getUserByUsername = async (username) => {
  return await get('SELECT * FROM users WHERE username = ?', [username]);
};

const getUserById = async (id) => {
  return await get('SELECT id, username, email, bio, avatar_url, created_at FROM users WHERE id = ?', [id]);
};

const validateUser = async (username, password) => {
  const user = await getUserByUsername(username);
  if (!user) return null;
  const isValid = bcrypt.compareSync(password, user.password_hash);
  return isValid ? { id: user.id, username: user.username, email: user.email, bio: user.bio, avatar_url: user.avatar_url } : null;
};

const updateUser = async (id, updates) => {
  const allowedFields = ['bio', 'avatar_url'];
  const fields = Object.keys(updates).filter(key => allowedFields.includes(key));
  if (fields.length === 0) return { success: false, error: 'No valid fields' };
  const setClause = fields.map(field => `${field} = ?`).join(', ');
  const values = [...fields.map(field => updates[field]), id];
  try {
    await run(`UPDATE users SET ${setClause} WHERE id = ?`, values);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

const createPost = async (userId, content) => {
  const result = await run('INSERT INTO posts (user_id, content) VALUES (?, ?)', [userId, content]);
  return result.lastID;
};

const getPostById = async (id) => {
  return await get(`SELECT p.*, u.username, u.avatar_url,
    (SELECT COUNT(*) FROM likes WHERE post_id = p.id) as like_count,
    (SELECT COUNT(*) FROM comments WHERE post_id = p.id) as comment_count
    FROM posts p JOIN users u ON p.user_id = u.id WHERE p.id = ?`, [id]);
};

const getFeedPosts = async (userId, limit = 50) => {
  return await all(`SELECT p.*, u.username, u.avatar_url,
    (SELECT COUNT(*) FROM likes WHERE post_id = p.id) as like_count,
    (SELECT COUNT(*) FROM comments WHERE post_id = p.id) as comment_count,
    EXISTS(SELECT 1 FROM likes WHERE post_id = p.id AND user_id = ?) as is_liked
    FROM posts p JOIN users u ON p.user_id = u.id
    WHERE p.user_id = ? OR p.user_id IN (SELECT following_id FROM follows WHERE follower_id = ?)
    ORDER BY p.created_at DESC LIMIT ?`, [userId, userId, userId, limit]);
};

const getAllPosts = async (limit = 50) => {
  return await all(`SELECT p.*, u.username, u.avatar_url,
    (SELECT COUNT(*) FROM likes WHERE post_id = p.id) as like_count,
    (SELECT COUNT(*) FROM comments WHERE post_id = p.id) as comment_count
    FROM posts p JOIN users u ON p.user_id = u.id ORDER BY p.created_at DESC LIMIT ?`, [limit]);
};

const getUserPosts = async (userId, limit = 50) => {
  return await all(`SELECT p.*, u.username, u.avatar_url,
    (SELECT COUNT(*) FROM likes WHERE post_id = p.id) as like_count,
    (SELECT COUNT(*) FROM comments WHERE post_id = p.id) as comment_count
    FROM posts p JOIN users u ON p.user_id = u.id WHERE p.user_id = ? ORDER BY p.created_at DESC LIMIT ?`, [userId, limit]);
};

const deletePost = async (postId, userId) => {
  const result = await run('DELETE FROM posts WHERE id = ? AND user_id = ?', [postId, userId]);
  return result.changes > 0;
};

const createComment = async (postId, userId, content) => {
  const result = await run('INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)', [postId, userId, content]);
  return result.lastID;
};

const getCommentsByPost = async (postId) => {
  return await all(`SELECT c.*, u.username, u.avatar_url FROM comments c
    JOIN users u ON c.user_id = u.id WHERE c.post_id = ? ORDER BY c.created_at ASC`, [postId]);
};

const deleteComment = async (commentId, userId) => {
  const result = await run('DELETE FROM comments WHERE id = ? AND user_id = ?', [commentId, userId]);
  return result.changes > 0;
};

const toggleLike = async (postId, userId) => {
  const existing = await get('SELECT id FROM likes WHERE post_id = ? AND user_id = ?', [postId, userId]);
  if (existing) {
    await run('DELETE FROM likes WHERE post_id = ? AND user_id = ?', [postId, userId]);
    return { liked: false };
  } else {
    await run('INSERT INTO likes (post_id, user_id) VALUES (?, ?)', [postId, userId]);
    return { liked: true };
  }
};

const toggleFollow = async (followerId, followingId) => {
  if (followerId == followingId) return { success: false, error: 'Cannot follow yourself' };
  const existing = await get('SELECT id FROM follows WHERE follower_id = ? AND following_id = ?', [followerId, followingId]);
  if (existing) {
    await run('DELETE FROM follows WHERE follower_id = ? AND following_id = ?', [followerId, followingId]);
    return { following: false };
  } else {
    await run('INSERT INTO follows (follower_id, following_id) VALUES (?, ?)', [followerId, followingId]);
    return { following: true };
  }
};

const getFollowStats = async (userId) => {
  const followers = await get('SELECT COUNT(*) as count FROM follows WHERE following_id = ?', [userId]);
  const following = await get('SELECT COUNT(*) as count FROM follows WHERE follower_id = ?', [userId]);
  return { followers: followers.count, following: following.count };
};

const isFollowing = async (followerId, followingId) => {
  const result = await get('SELECT id FROM follows WHERE follower_id = ? AND following_id = ?', [followerId, followingId]);
  return !!result;
};

const searchUsers = async (query, limit = 20) => {
  return await all('SELECT id, username, bio, avatar_url FROM users WHERE username LIKE ? OR bio LIKE ? LIMIT ?', [`%${query}%`, `%${query}%`, limit]);
};

module.exports = {
  createUser, getUserByUsername, getUserById, validateUser, updateUser,
  createPost, getPostById, getFeedPosts, getAllPosts, getUserPosts, deletePost,
  createComment, getCommentsByPost, deleteComment, toggleLike,
  toggleFollow, getFollowStats, isFollowing, searchUsers, db
};
