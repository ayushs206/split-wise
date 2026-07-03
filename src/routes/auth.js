import { Router } from 'express';
import jwt from 'jsonwebtoken';

import { User } from '../models/User.js';
import { verifyJWT } from '../middlewares/jwt.js';

const router = Router();

const refreshCookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000
};

async function generateAuthToken(userId) {
    try {
        const user = await User.findById(userId);
        if (!user) {
            throw new Error('User not found');
        }

        const accessToken = user.generateAccessToken();

        let refreshIsvalid = false;
        try {
            jwt.verify(user.refreshToken, process.env.TOKEN_SECRET);
            refreshIsvalid = true;
        } catch (error) {
            // Ignore refresh token verification error
        }
        if (refreshIsvalid) {
            return { accessToken, refreshToken: user.refreshToken };
        }

        const refreshToken = user.generateRefreshToken();

        user.refreshToken = refreshToken;
        await user.save();

        return { accessToken, refreshToken };
    } catch (error) {
        console.error('Error generating auth token:', error);
        throw error;
    }
}

router.route('/login')
    .post(
        async (req, res) => {
            try {
                if (!req.body) {
                    return res.status(400).json({ message: 'Request body is missing' });
                }

                const { username, password } = req.body;
                if (!username || !password) {
                    return res.status(400).json({ message: 'Username and password are required' });
                }

                const user = await User.findOne({ username });
                if (!user) {
                    return res.status(401).json({ message: 'Invalid credentials' });
                }

                const isMatch = await user.comparePassword(password);
                if (!isMatch) {
                    return res.status(401).json({ message: 'Invalid credentials' });
                }

                const { accessToken, refreshToken } = await generateAuthToken(user._id);

                res.status(200)
                    .cookie('refreshToken', refreshToken, refreshCookieOptions)
                    .json({ accessToken, userData: { username: user.username } });

            } catch (err) {
                console.error(err);
                res.status(500).json({ message: 'Internal server error' });
            }
        })

router.route('/register')
    .post(
        async (req, res) => {
            try {
                if (!req.body) {
                    return res.status(400).json({ message: 'Request body is missing' });
                }

                const { username, password } = req.body;
                if (!username || !password) {
                    return res.status(400).json({ message: 'Username and password are required' });
                }

                const existingUser = await User.findOne({ username });
                if (existingUser) {
                    return res.status(409).json({ message: 'Username already taken' });
                }

                const user = await User.create({ username, password });
                if (!user) {
                    return res.status(500).json({ message: 'Failed to create user' });
                }

                const { accessToken, refreshToken } = await generateAuthToken(user._id);

                res.status(201)
                    .cookie('refreshToken', refreshToken, refreshCookieOptions)
                    .json({ userData: { username: user.username }, accessToken });

            } catch (err) {
                console.error(err);
                res.status(500).json({ message: 'Internal server error' });
            }
        })

router.route('/me')
    .get(
        verifyJWT,
        async (req, res) => {
            try {
                res.status(200).json({
                    userData: { username: req.user.username },
                    accessToken: req.accessToken ?? null
                });
            } catch (err) {
                console.error(err);
                res.status(500).json({ message: 'Internal server error' });
            }
        }
    )

router.route('/logout')
    .post(
        async (req, res) => {
            try {
                const { refreshToken } = req.cookies;

                if (refreshToken) {
                    await User.findOneAndUpdate({ refreshToken }, { $set: { refreshToken: null } });
                }

                res.clearCookie('refreshToken', {
                    httpOnly: true,
                    secure: process.env.NODE_ENV === 'production',
                    sameSite: 'strict'
                });

                res.status(200).json({ message: 'Logged out successfully' });
            } catch (err) {
                console.error(err);
                res.status(500).json({ message: 'Internal server error' });
            }
        }
    )

export default router;