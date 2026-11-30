import User from "../models/User.js";
import Profile from "../models/Profile.js";
import UserSession from "../models/UserSession.js";
import SupportQuery from "../models/SupportQuery.js";
import PlaybackStream from "../models/PlaybackStream.js";

/**
 * Removes an account, whether the student or an admin asked. Viewing records (PlaybackLog) stay, so a leaked
 * recording can still be traced; they expire by themselves after a year.
 */
export async function deleteAccountData(user) {
  const userId = user._id;
  await Promise.all([
    Profile.findByIdAndDelete(user.additionalDetails),
    UserSession.deleteMany({ user: userId }),
    PlaybackStream.deleteMany({ user: userId }),
    SupportQuery.deleteMany({ user: userId }),
  ]);
  await User.findByIdAndDelete(userId); // last, so a failure above can be tried again
}
