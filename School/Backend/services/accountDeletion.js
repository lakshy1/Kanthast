import User from "../models/User.js";
import Profile from "../models/Profile.js";
import UserSession from "../models/UserSession.js";
import SupportQuery from "../models/SupportQuery.js";
import PlaybackStream from "../models/PlaybackStream.js";
import VideoGeneration from "../models/VideoGeneration.js";
import LessonProgress from "../models/LessonProgress.js";
import Doubt from "../models/Doubt.js";
import DoubtReply from "../models/DoubtReply.js";

// The student's own words go. The rows stay, emptied, so classmates' threads and moderation records still make sense.
async function removeDoubtText(userId) {
  const gone = { status: "removed", holdReason: "deleted_by_author" };
  const replies = await DoubtReply.find({ author: userId }).select("_id doubt").lean();
  for (const reply of replies) {
    // Matching on "live" keeps the reply count right if this runs a second time.
    const { modifiedCount } = await DoubtReply.updateOne({ _id: reply._id, status: "live" }, { $set: gone });
    if (modifiedCount) await Doubt.updateOne({ _id: reply.doubt }, { $inc: { replyCount: -1 } });
  }
  await Promise.all([
    Doubt.updateMany({ acceptedReply: { $in: replies.map((r) => r._id) } }, { $set: { acceptedReply: null } }),
    DoubtReply.updateMany({ author: userId }, { $set: { ...gone, body: "[deleted]" }, $inc: { modVersion: 1 } }),
    Doubt.updateMany(
      { author: userId },
      { $set: { ...gone, title: "[deleted]", body: "", chapter: "", sourceChatSession: "" }, $inc: { modVersion: 1 } }
    ),
  ]);
}

/**
 * Removes an account, whether the student or an admin asked. Viewing records (PlaybackLog) stay, so a leaked
 * recording can still be traced; they expire by themselves after a year.
 */
export async function deleteAccountData(user) {
  const userId = user._id;
  await removeDoubtText(userId);
  await Promise.all([
    Profile.findByIdAndDelete(user.additionalDetails),
    UserSession.deleteMany({ user: userId }),
    PlaybackStream.deleteMany({ user: userId }),
    SupportQuery.deleteMany({ user: userId }),
    VideoGeneration.deleteMany({ user: userId }),
    LessonProgress.deleteMany({ user: userId }),
  ]);
  await User.findByIdAndDelete(userId); // last, so a failure above can be tried again
}
