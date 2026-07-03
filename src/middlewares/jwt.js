import jwt from "jsonwebtoken";

import { User } from "../models/User.js";

async function generateTokens(userId) {
    try {
        const user = await User.findById(userId);
        if (!user) throw new Error("Invalid credentials");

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
        throw new Error("Error generating tokens: " + error.message);
    }
}

export const verifyJWT = async (req, res, next) => {

    const accessToken = req.headers["authorization"]?.split(" ")[1] || req.cookies.accessToken;
    const refreshToken = req.cookies.refreshToken;

    if (!accessToken && !refreshToken) {
        return res.status(401).json({ message: "Access denied, login required" });
    }

    if (accessToken) {

        try {
            const decoded = jwt.verify(accessToken, process.env.TOKEN_SECRET);
            const userId = decoded._id;

            const user = await User.findById(userId)
                .select("-password -refreshToken");

            if (!user) {
                return res.status(401).json({ message: "Invalid credentials" });
            }

            req.user = user;
            req.accessToken = accessToken;
            return next();
        } catch (err) {
            if (err.name !== "TokenExpiredError") {
                return res.status(401).json({ message: "Invalid access token" });
            }
        }
    }

    if (!refreshToken) {
        return res.status(401).json({ message: "Session expired, login again" });
    }

    try {
        const decoded = jwt.verify(refreshToken, process.env.TOKEN_SECRET);
        const userId = decoded._id;

        const user = await User.findById(userId);
        if (!user || user.refreshToken !== refreshToken) {
            return res.status(401).json({ message: "Invalid refresh token" });
        }

        const foundUser = await User.findById(userId)
            .select("-password -refreshToken");

        if (!foundUser) return res.status(401).json({ message: "Invalid credentials" });

        const { accessToken: newAccessToken, refreshToken: newRefreshToken } = await generateTokens(userId);

        res.cookie('refreshToken', newRefreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 7 * 24 * 60 * 60 * 1000
        });

        res.setHeader("Authorization", "Bearer " + newAccessToken);
        req.user = foundUser;
        req.accessToken = newAccessToken;

        return next();
    } catch (err) {
        console.error("Error verifying refresh token:", err);
        return res.status(401).json({ message: "Refresh token expired, login again" });
    }

}