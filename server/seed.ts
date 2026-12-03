import bcrypt from "bcryptjs";
import { connectDatabase } from "./db.js";
import { config } from "./config.js";
import { Banner, Channel, Media, Plan, PromoCode, SportEvent, Subscription, User } from "./models.js";
import mongoose from "mongoose";

const image = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1200&q=80`;
const hls = "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8";
const dash = "https://storage.googleapis.com/shaka-demo-assets/angel-one/dash.mpd";
const now = new Date();
const hour = 60 * 60 * 1000;

type Movie = { slug: string; title: string; year: number; genres: string[]; region: string; language: string; rating: number; duration: number; synopsis: string; hue: string; tags: string[]; poster: string; quality?: string; minimumPlan?: string; backdrop?: string };
const movies: Movie[] = [
  { slug: "aurora-protocol", title: "Aurora Protocol", year: 2025, genres: ["Sci-Fi", "Thriller"], region: "Hollywood", language: "English", rating: 8.7, duration: 128, synopsis: "A deep-space signal forces an isolated engineer to choose between saving her crew and revealing the truth buried at the edge of the solar system.", hue: "sky", tags: ["trending", "topRated", "recent", "original"], poster: image("photo-1446776811953-b23d57bd21aa"), backdrop: image("photo-1451187580459-43490279c0fa"), quality: "4K", minimumPlan: "PREMIUM" },
  { slug: "glass-horizon", title: "Glass Horizon", year: 2024, genres: ["Drama", "Mystery"], region: "Hollywood", language: "English", rating: 8.2, duration: 116, synopsis: "A photojournalist returns to a coastal town where every picture she takes exposes a different version of the past.", hue: "teal", tags: ["trending", "topRated"], poster: image("photo-1519681393784-d120267933ba"), quality: "4K", minimumPlan: "PREMIUM" },
  { slug: "last-train-to-vega", title: "Last Train to Vega", year: 2026, genres: ["Sci-Fi", "Action"], region: "Hollywood", language: "English", rating: 8.5, duration: 134, synopsis: "The final evacuation train leaves a dying colony with one passenger who was never supposed to board.", hue: "violet", tags: ["trending", "recent", "original"], poster: image("photo-1500534623283-312aade485b7"), quality: "4K", minimumPlan: "ULTIMATE" },
  { slug: "the-undertow", title: "The Undertow", year: 2023, genres: ["Thriller", "Drama"], region: "Hollywood", language: "English", rating: 7.9, duration: 109, synopsis: "A missing-person case pulls a retired detective into the riptide of a town that has perfected the art of forgetting.", hue: "blue", tags: ["topRated"], poster: image("photo-1470071459604-3b5ec3a7fe05") },
  { slug: "monsoon-letters", title: "Monsoon Letters", year: 2025, genres: ["Romance", "Drama"], region: "Bollywood", language: "Hindi", rating: 8.1, duration: 142, synopsis: "Two strangers exchange letters through a monsoon-season train delay and discover their lives have quietly crossed for years.", hue: "rose", tags: ["trending", "recent"], poster: image("photo-1518709268805-4e9042af9f23"), minimumPlan: "BASIC" },
  { slug: "dil-se-digital", title: "Dil Se Digital", year: 2024, genres: ["Romance", "Comedy"], region: "Bollywood", language: "Hindi", rating: 7.4, duration: 125, synopsis: "A matchmaker who does not believe in algorithms must test her own app on the one person who knows her best.", hue: "pink", tags: ["recent"], poster: image("photo-1514525253161-7a46d19cd819"), minimumPlan: "BASIC" },
  { slug: "vayuputra", title: "Vayuputra", year: 2025, genres: ["Action", "Drama"], region: "South Indian", language: "Telugu", rating: 8.4, duration: 151, synopsis: "A storm-chasing pilot discovers a forgotten mountain village whose survival depends on a legend only he can fly.", hue: "orange", tags: ["trending", "topRated"], poster: image("photo-1519681393784-d120267933ba"), minimumPlan: "BASIC" },
  { slug: "fireline", title: "Fireline", year: 2024, genres: ["Action", "Thriller"], region: "South Indian", language: "Tamil", rating: 7.8, duration: 138, synopsis: "A wildfire crew uncovers an organized arson ring operating inside the evacuation zone.", hue: "red", tags: ["recent"], poster: image("photo-1470071459604-3b5ec3a7fe05"), minimumPlan: "BASIC" },
  { slug: "the-blue-hour", title: "The Blue Hour", year: 2023, genres: ["Drama", "Mystery"], region: "Bengali", language: "Bengali", rating: 8.6, duration: 104, synopsis: "At the hour between night and day, a Kolkata radiographer begins receiving calls from a voice that has not existed for twenty years.", hue: "indigo", tags: ["topRated", "original"], poster: image("photo-1481627834876-b7833e8f5570"), minimumPlan: "BASIC" },
  { slug: "seoul-after-dark", title: "Seoul After Dark", year: 2025, genres: ["Thriller", "Action"], region: "Korean", language: "Korean", rating: 8.8, duration: 119, synopsis: "A night-shift courier races across Seoul with a package that three criminal networks will do anything to intercept.", hue: "cyan", tags: ["trending", "topRated", "recent"], poster: image("photo-1492144534655-ae79c964c9d7"), quality: "4K", minimumPlan: "PREMIUM" },
  { slug: "paper-moon", title: "Paper Moon", year: 2024, genres: ["Romance", "Drama"], region: "Korean", language: "Korean", rating: 8.0, duration: 112, synopsis: "A reclusive children's book illustrator and a burnt-out courtroom artist spend one autumn drawing the same city from opposite ends.", hue: "slate", tags: ["recent"], poster: image("photo-1485846234645-a62644f84728") },
  { slug: "silent-river", title: "Silent River", year: 2025, genres: ["Drama", "Mystery"], region: "Chinese", language: "Mandarin", rating: 8.3, duration: 124, synopsis: "When a river changes course, a village discovers the evidence of a decades-old bargain that kept its families alive.", hue: "emerald", tags: ["recent", "topRated"], poster: image("photo-1500534623283-312aade485b7"), minimumPlan: "BASIC" },
  { slug: "bosphorus-nights", title: "Bosphorus Nights", year: 2024, genres: ["Drama", "Thriller"], region: "Turkish", language: "Turkish", rating: 7.9, duration: 117, synopsis: "A ferry captain becomes an unwilling witness to a political conspiracy crossing the water between two continents.", hue: "purple", tags: ["trending"], poster: image("photo-1517604931442-7e0c8ed2963c") },
  { slug: "karachi-to-lahore", title: "Karachi to Lahore", year: 2023, genres: ["Comedy", "Drama"], region: "Pakistani", language: "Urdu", rating: 7.6, duration: 108, synopsis: "Three estranged cousins share one broken van and a thousand kilometres of unfinished family business.", hue: "amber", tags: ["recent"], poster: image("photo-1493711662062-fa541adb3fc8") },
  { slug: "north-of-silence", title: "North of Silence", year: 2022, genres: ["Documentary", "Drama"], region: "International", language: "English", rating: 8.9, duration: 96, synopsis: "A cinematic portrait of the last residents of a polar research station as they prepare to leave the ice behind.", hue: "ice", tags: ["topRated", "original"], poster: image("photo-1483347756197-71ef80e95f73"), quality: "4K", minimumPlan: "PREMIUM" },
  { slug: "atlas-of-ashes", title: "Atlas of Ashes", year: 2026, genres: ["Horror", "Drama"], region: "International", language: "Spanish", rating: 8.1, duration: 111, synopsis: "A restorer of antique maps finds a coastline that no ship has ever reached, and a warning written in smoke.", hue: "stone", tags: ["recent", "original"], poster: image("photo-1503435980610-a51f3ddfee50"), quality: "4K", minimumPlan: "PREMIUM" },
];

type Series = { slug: string; title: string; year: number; genres: string[]; region: string; language: string; rating: number; synopsis: string; tags: string[]; poster: string; minimumPlan: string; seasons: { number: number; episodes: { key: string; number: number; title: string; synopsis: string; duration: number }[] }[] };
const series: Series[] = [
  { slug: "neon-district", title: "Neon District", year: 2025, genres: ["Sci-Fi", "Thriller"], region: "Korean", language: "Korean", rating: 9.0, synopsis: "A city detective follows a trail of synthetic memories through a district that rewrites itself every night.", tags: ["trending", "topRated", "recent", "original"], poster: image("photo-1493711662062-fa541adb3fc8"), minimumPlan: "PREMIUM", seasons: [
    { number: 1, episodes: [
      { key: "s1e1", number: 1, title: "Afterimage", synopsis: "Detective Yun finds a witness whose memory belongs to someone else.", duration: 52 },
      { key: "s1e2", number: 2, title: "The Wetware Market", synopsis: "A district broker offers Yun the memory of the murder.", duration: 49 },
      { key: "s1e3", number: 3, title: "Ghost Frequency", synopsis: "The city's public screens begin broadcasting the same missing child.", duration: 55 },
      { key: "s1e4", number: 4, title: "Night Reset", synopsis: "Yun discovers why the district erases itself at 4:04 every morning.", duration: 58 },
    ]},
    { number: 2, episodes: [
      { key: "s2e1", number: 1, title: "New Skin", synopsis: "Six months later, a new identity steps into the district.", duration: 53 },
      { key: "s2e2", number: 2, title: "The Blank Archive", synopsis: "An unused memory archive holds a single impossible file.", duration: 50 },
    ]},
  ]},
  { slug: "the-last-meridian", title: "The Last Meridian", year: 2024, genres: ["Thriller", "Mystery"], region: "Hollywood", language: "English", rating: 8.6, synopsis: "A navigator's final voyage becomes a hunt for the map that was deliberately removed from every atlas.", tags: ["trending", "topRated", "original"], poster: image("photo-1478720568477-152d9b164e26"), minimumPlan: "PREMIUM", seasons: [
    { number: 1, episodes: [
      { key: "s1e1", number: 1, title: "The Empty Chart", synopsis: "Tides wash a brass compass onto a beach with an impossible bearing.", duration: 47 },
      { key: "s1e2", number: 2, title: "Dead Reckoning", synopsis: "The crew crosses into water absent from every navigation system.", duration: 51 },
      { key: "s1e3", number: 3, title: "The Meridian", synopsis: "A second ship appears exactly where their own should be.", duration: 54 },
    ]},
  ]},
  { slug: "kitchen-dynasty", title: "Kitchen Dynasty", year: 2025, genres: ["Comedy", "Drama"], region: "International", language: "English", rating: 7.8, synopsis: "Three siblings inherit a legendary restaurant, its impossible recipes and the critics who want it closed.", tags: ["recent"], poster: image("photo-1502672260266-1c1ef2d93688"), minimumPlan: "BASIC", seasons: [
    { number: 1, episodes: [
      { key: "s1e1", number: 1, title: "Table for None", synopsis: "The family reopens the dining room without agreeing on the menu.", duration: 32 },
      { key: "s1e2", number: 2, title: "Secret Sauce", synopsis: "A rival chef claims the dynasty's signature dish was stolen.", duration: 35 },
      { key: "s1e3", number: 3, title: "Service", synopsis: "One bad review turns a quiet Tuesday into a full-blown crisis.", duration: 34 },
    ]},
  ]},
  { slug: "signal-nine", title: "Signal Nine", year: 2023, genres: ["Sci-Fi", "Mystery"], region: "International", language: "English", rating: 8.2, synopsis: "A volunteer radio astronomer receives nine seconds of a broadcast that has not been sent yet.", tags: ["topRated", "original"], poster: image("photo-1470071459604-3b5ec3a7fe05"), minimumPlan: "BASIC", seasons: [
    { number: 1, episodes: [
      { key: "s1e1", number: 1, title: "Nine Seconds", synopsis: "The first broadcast predicts a storm that arrives twelve hours later.", duration: 41 },
      { key: "s1e2", number: 2, title: "Footprint", synopsis: "The signal includes a voice that belongs to the listener.", duration: 44 },
      { key: "s1e3", number: 3, title: "Delay", synopsis: "The team discovers the signal is a reply to a question they have not asked.", duration: 46 },
    ]},
  ]},
  { slug: "karakoram", title: "Karakoram", year: 2026, genres: ["Adventure", "Documentary"], region: "Pakistani", language: "Urdu", rating: 8.5, synopsis: "A high-altitude rescue unit faces the winter season that will redefine the mountain.", tags: ["recent", "original"], poster: image("photo-1483347756197-71ef80e95f73"), minimumPlan: "PREMIUM", seasons: [
    { number: 1, episodes: [
      { key: "s1e1", number: 1, title: "Whiteout", synopsis: "A climber's beacon activates above the rescue ceiling.", duration: 48 },
      { key: "s1e2", number: 2, title: "The Ridge", synopsis: "The team crosses a ridge where no route has ever been mapped.", duration: 51 },
      { key: "s1e3", number: 3, title: "Return Window", synopsis: "A closing weather window forces an impossible decision.", duration: 50 },
    ]},
  ]},
];

const plans = [
  { code: "FREE", name: "Free", tagline: "Discover Playbeat", monthlyPrice: 0, yearlyPrice: 0, quality: "SD", devices: 1, rank: 0, features: ["Limited catalogue", "Standard definition", "Ad-supported"] },
  { code: "BASIC", name: "Basic", tagline: "For everyday viewing", monthlyPrice: 6.99, yearlyPrice: 69.99, quality: "HD", devices: 2, rank: 1, features: ["HD streaming", "Movies and series", "Watch on 2 devices", "No ads"] },
  { code: "PREMIUM", name: "Premium", tagline: "The complete experience", monthlyPrice: 12.99, yearlyPrice: 129.99, quality: "Full HD", devices: 4, rank: 2, features: ["Full HD streaming", "Movies, series and live sports", "Download on 4 devices", "No ads"] },
  { code: "ULTIMATE", name: "Ultimate", tagline: "Nothing held back", monthlyPrice: 19.99, yearlyPrice: 199.99, quality: "4K UHD", devices: 6, rank: 3, features: ["4K UHD where available", "Premium originals", "Live sports and licensed TV", "6 devices", "Spatial audio"] },
];

const channels = [
  ["pb-news", "PB News", "News", "International", "English", 210],
  ["pb-sports", "PB Sports", "Sports", "International", "English", 24],
  ["pb-cinema", "PB Cinema", "Movies", "International", "English", 278],
  ["pb-kids", "PB Kids", "Kids", "International", "English", 198],
  ["pb-world", "PB World", "International", "International", "English", 202],
  ["pb-music", "PB Music", "Entertainment", "International", "English", 284],
  ["pb-explore", "PB Explore", "Documentary", "International", "English", 154],
  ["pb-comedy", "PB Comedy", "Entertainment", "International", "English", 42],
];

const events = [
  { slug: "northbridge-vs-riverside", home: "Northbridge FC", away: "Riverside Athletic", league: "Global Premier League", sport: "Football", venue: "Northbridge Stadium", startAt: new Date(now.getTime() - 25 * 60 * 1000), status: "LIVE", score: "1 — 0", minimumPlan: "PREMIUM" },
  { slug: "harbour-vs-summit", home: "Harbour City", away: "Summit United", league: "Global Premier League", sport: "Football", venue: "Harbour Park", startAt: new Date(now.getTime() - 55 * 60 * 1000), status: "LIVE", score: "Q3 · 72 — 68", minimumPlan: "PREMIUM" },
  { slug: "coastal-vs-metro", home: "Coastal Kings", away: "Metro Titans", league: "International T20", sport: "Cricket", venue: "Coastal Oval", startAt: new Date(now.getTime() + 2 * hour), status: "UPCOMING", minimumPlan: "PREMIUM" },
  { slug: "open-court-final", home: "A. Moreau", away: "S. Nakamura", league: "Open Court Finals", sport: "Tennis", venue: "Centre Court", startAt: new Date(now.getTime() + 5 * hour), status: "UPCOMING", minimumPlan: "PREMIUM" },
  { slug: "harbour-grand-prix", home: "Harbour Grand Prix", away: "Round 12", league: "World Racing Series", sport: "Formula 1", venue: "Harbour Street Circuit", startAt: new Date(now.getTime() + 26 * hour), status: "UPCOMING", minimumPlan: "ULTIMATE" },
  { slug: "night-fight-42", home: "K. Reyes", away: "M. Volkov", league: "Night Fight Championship", sport: "UFC", venue: "Arena Nine", startAt: new Date(now.getTime() + 2 * 24 * hour), status: "UPCOMING", minimumPlan: "PREMIUM" },
  { slug: "summit-vs-harbour", home: "Summit United", away: "Harbour City", league: "Global Premier League", sport: "Football", venue: "Summit Field", startAt: new Date(now.getTime() + 3 * 24 * hour), status: "UPCOMING", minimumPlan: "PREMIUM" },
  { slug: "island-cup-final", home: "Island Sharks", away: "Desert Foxes", league: "Island Cup", sport: "Cricket", venue: "National Ground", startAt: new Date(now.getTime() + 4 * 24 * hour), status: "UPCOMING", minimumPlan: "PREMIUM" },
];

async function seed() {
  await connectDatabase();

  for (const plan of plans) {
    await Plan.findOneAndUpdate({ code: plan.code }, { $set: { ...plan, active: true, currency: "usd" } }, { upsert: true });
  }

  for (const movie of movies) {
    await Media.findOneAndUpdate({ slug: movie.slug }, {
      $set: {
        slug: movie.slug, kind: "movie", title: movie.title, synopsis: movie.synopsis, year: movie.year,
        genres: movie.genres, region: movie.region, language: movie.language, audioLanguages: [movie.language, "English"],
        rating: movie.rating, duration: movie.duration, quality: movie.quality ?? "HD", posterUrl: movie.poster,
        backdropUrl: movie.backdrop ?? movie.poster, streamUrl: hls, trailerUrl: hls,
        subtitles: [{ language: "en", label: "English", url: "" }],
        tags: movie.tags, minimumPlan: movie.minimumPlan ?? "FREE", isDemo: true, published: true, countries: ["ALL"],
      },
    }, { upsert: true });
  }

  for (const show of series) {
    await Media.findOneAndUpdate({ slug: show.slug }, {
      $set: {
        slug: show.slug, kind: "series", title: show.title, synopsis: show.synopsis, year: show.year,
        genres: show.genres, region: show.region, language: show.language, audioLanguages: [show.language, "English"],
        rating: show.rating, duration: 0, quality: "4K", posterUrl: show.poster, backdropUrl: show.poster,
        streamUrl: hls, trailerUrl: hls, subtitles: [{ language: "en", label: "English", url: "" }],
        seasons: show.seasons.map((season) => ({
          number: season.number,
          episodes: season.episodes.map((episode) => ({ ...episode, streamUrl: dash, thumbnailUrl: show.poster, introStart: 0, introEnd: 24, recapEnd: 12 })),
        })),
        tags: show.tags, minimumPlan: show.minimumPlan, isDemo: true, published: true, countries: ["ALL"],
      },
    }, { upsert: true });
  }

  for (const [slug, name, category, country, language, hue] of channels) {
    await Channel.findOneAndUpdate({ slug }, {
      $set: {
        slug, name, category, country, language, streamUrl: hls, logoUrl: undefined, licensed: true, isDemo: true,
        published: true, minimumPlan: category === "Sports" ? "PREMIUM" : "BASIC",
        epg: [
          { title: `${name} Morning`, startAt: new Date(now.getTime() - hour), endAt: new Date(now.getTime() + hour) },
          { title: `${name} Live`, startAt: new Date(now.getTime() + hour), endAt: new Date(now.getTime() + 2 * hour) },
          { title: `${name} Tonight`, startAt: new Date(now.getTime() + 2 * hour), endAt: new Date(now.getTime() + 4 * hour) },
        ],
        ...(Number.isFinite(hue) ? {} : {}),
      },
    }, { upsert: true });
  }

  for (const event of events) {
    await SportEvent.findOneAndUpdate({ slug: event.slug }, {
      $set: { ...event, endAt: new Date(event.startAt.getTime() + 3 * hour), streamUrl: hls, licensed: true, isDemo: true, published: true, posterUrl: image("photo-1461896836934-ffe607ba8211") },
    }, { upsert: true });
  }

  const bannerItems = [
    { media: "aurora-protocol", title: "Aurora Protocol", subtitle: "The signal was never meant to be found. Stream the Playbeat original now.", position: 0, active: true },
    { media: "seoul-after-dark", title: "Seoul After Dark", subtitle: "One night. One package. No way back.", position: 1, active: true },
    { media: "neon-district", title: "Neon District", subtitle: "Every memory has a price. Every night starts again.", position: 2, active: true },
  ];
  await Banner.deleteMany({});
  await Banner.insertMany(bannerItems);
  await PromoCode.findOneAndUpdate({ code: "WELCOME10" }, { $set: { code: "WELCOME10", percentOff: 10, active: true } }, { upsert: true });

  const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (adminEmail && adminPassword) {
    if (adminPassword.length < 8) throw new Error("ADMIN_PASSWORD must be at least 8 characters.");
    const existing = await User.findOne({ email: adminEmail });
    if (existing) {
      existing.roles = ["USER", "SUPER_ADMIN"];
      existing.emailVerifiedAt = existing.emailVerifiedAt ?? new Date();
      await existing.save();
    } else {
      const admin = await User.create({ email: adminEmail, name: "Playbeat Admin", passwordHash: await bcrypt.hash(adminPassword, 12), roles: ["USER", "SUPER_ADMIN"], emailVerifiedAt: new Date() });
      await Subscription.create({ user: admin._id, plan: "ULTIMATE", status: "ACTIVE", provider: "NONE" });
    }
    console.log(`Administrator ready: ${adminEmail}`);
  } else {
    console.warn("ADMIN_EMAIL and ADMIN_PASSWORD were not set; no administrator was created.");
  }

  console.log(`Seeded ${movies.length} movies, ${series.length} series, ${channels.length} channels, ${events.length} sports events and ${plans.length} plans.`);
  console.log("All seeded video sources are public demo streams and are labelled in the interface.");
  await mongoose.disconnect();
}

seed().catch(async (error) => {
  console.error(error);
  await mongoose.disconnect();
  process.exit(1);
});
