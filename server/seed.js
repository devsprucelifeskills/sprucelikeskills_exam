import "dotenv/config";
import bcrypt from "bcrypt";

import { authConnection } from "./config/db.js";
import User from "./model/user.model.js";

const seedUser = async () => {
    try {
        await authConnection.asPromise();
        console.log("MongoDB Connected for seeding");

        const testEmail = "testuser@example.com"; // CHANGE THIS to your email to test
        const testPassword = "password123"; // Test password
        const existingUser = await User.findOne({ email: testEmail });

        if (existingUser) {
            console.log("User already exists. Updating password for local login test.");
            existingUser.password = await bcrypt.hash(testPassword, 6);
            await existingUser.save();
        } else {
            const hashedPassword = await bcrypt.hash(testPassword, 6);
            await User.create({
                name: "Test Admin",
                email: testEmail,
                role: "admin",
                password: hashedPassword
            });
            console.log(`User ${testEmail} created with admin role and password: ${testPassword}`);
        }
    } catch (err) {
        console.error(err);
    } finally {
        await authConnection.close(false);
    }
};

seedUser();
