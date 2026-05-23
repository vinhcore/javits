import { db } from './lib/db';
async function run() {
  try {
    const user = await db.user.findFirst();
    if (!user) {
      console.log("No user found.");
      return;
    }
    console.log("User:", user.id);
    const r = await db.reminder.create({
      data: {
        userId: user.id,
        name: "Test",
        time: "08:00",
        daysOfWeek: [1, 2, 3]
      }
    });
    console.log("Success:", r);
  } catch(e) {
    console.error("Error:", e);
  }
}
run();
