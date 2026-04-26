import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { messageModel } from './message.schema.js';

export const app = express();
app.use(cors());

export const server = http.createServer(app);

const io = new Server(server, {
    cors: {
        origin: '*',
        methods: ["GET", "POST"]
    }
});

io.on("connection", (socket) => {
    console.log("Connection made.");

    socket.on("join", async (data) => {
        // 1. Join the socket room
        socket.join(data.room);

        // 2. Calculate the start time (e.g., last 24 hours)
        // We subtract the range in hours from the current time
        const rangeInHours = data.range || 24; 
        const startTime = new Date(Date.now() - rangeInHours * 60 * 60 * 1000);

        try {
            // 3. Retrieve messages sent after the startTime
            // .sort({ timestamp: 1 }) ensures chronological order (newest at bottom)
            const previousMessages = await messageModel.find({
                room: data.room,
                timestamp: { $gte: startTime }
            }).sort({ timestamp: 1 });

            // 4. Send the history only to the user who joined
            socket.emit("load_messages", previousMessages);

            // 5. Emit a welcome message to the user
            socket.emit("message", {
                username: "System",
                text: `Welcome to the ${data.room} room, ${data.username}!`
            });

        } catch (error) {
            console.error("Error loading messages:", error);
        }
    });

    socket.on("sendMessage", async (data) => {
        // Create and save the message with a timestamp
        const message = new messageModel({
            username: data.username,
            text: data.message,
            room: data.room,
            timestamp: new Date() // Ensure your schema has this field
        });

        await message.save();

        // Broadcast the received message to all users in the same room
        io.to(data.room).emit("message", {
            username: data.username,
            text: data.message
        });
    });

    socket.on("disconnect", () => {
        console.log("Connection disconnected.");
    });
});