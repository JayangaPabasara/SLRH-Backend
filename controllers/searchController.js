import Race from "../models/race.js";
import NewsAndBlog from "../models/newsAndBlogs.js";
import PhotoGallery from "../models/photo.js";
import Video from "../models/video.js";
import LiveCoverage from "../models/liveCoverage.js";
import Player from "../models/player.js";
import Team from "../models/team.js";

// Helper: normalize a DB record into the shape frontend expects
const toResult = (doc, opts = {}) => {
  const id = doc._id || doc.id;
  const title =
    doc[opts.titleField] || doc.name || doc.title || doc.teamName || "";
  const desc = doc[opts.descField] || doc.header || doc.description || "";
  const image = opts.imageField ? doc[opts.imageField] || "" : "";
  return {
    ...doc,
    _id: id,
    type: opts.type || "mixed",
    searchTitle: title,
    searchDescription: desc,
    searchImage: image,
  };
};

const universalSearch = async (req, res) => {
  try {
    const { q = "", tags = "", type = "all", limit = 10, page = 1 } = req.query;

    const tagsArray = tags
      ? tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
      : [];

    const skip = Math.max(0, parseInt(page) - 1) * parseInt(limit);
    const searchRegex = q && q.trim().length ? new RegExp(q.trim(), "i") : null;

    const results = {
      races: [],
      news: [],
      blogs: [],
      photos: [],
      videos: [],
      liveCoverage: [],
      players: [],
      teams: [],
      total: 0,
    };

    // Helper to build criteria using tags OR text
    const buildCriteria = (textFields = []) => {
      const orClauses = [];

      // tags match (any of provided tags)
      if (tagsArray.length > 0) {
        orClauses.push({ tags: { $in: tagsArray } });
      }

      // text match across provided fields (first non-empty)
      if (searchRegex && textFields.length > 0) {
        const toOr = textFields.map((f) => ({ [f]: searchRegex }));
        orClauses.push(...toOr);
      }

      if (orClauses.length === 0) {
        return { $expr: { $eq: [1, 0] } };
      }

      return { $or: orClauses };
    };

    // RACES
    if (type === "all" || type === "races") {
      const criteria = buildCriteria([
        "name",
        "trackName",
        "location",
        "category",
      ]);
      const races = await Race.find(criteria)
        .select("name description location trackName category date banner tags")
        .sort({ date: -1 })
        .skip(type === "races" ? skip : 0)
        .limit(type === "races" ? parseInt(limit) : 5)
        .lean();

      results.races = races.map((r) =>
        toResult(r, {
          type: "race",
          titleField: "name",
          descField: "description",
          imageField: "banner",
        })
      );
    }

    // NEWS & BLOGS
    if (type === "all" || type === "news" || type === "blogs") {
      const criteriaBase = buildCriteria(["title", "header", "author"]);
      const criteria = { ...criteriaBase, adminApproval: true };

      if (type === "news") criteria.type = "News";
      if (type === "blogs") criteria.type = "Blog";

      const newsBlogs = await NewsAndBlog.find(criteria)
        .select("type title header bannerImage tags author createdAt")
        .sort({ createdAt: -1 })
        .skip(type === "news" || type === "blogs" ? skip : 0)
        .limit(type === "news" || type === "blogs" ? parseInt(limit) : 5)
        .lean();

      newsBlogs.forEach((item) => {
        const mapped = toResult(item, {
          type: item.type ? item.type.toLowerCase() : "news",
          titleField: "title",
          descField: "header",
          imageField: "bannerImage",
        });
        if (item.type === "News") results.news.push(mapped);
        else results.blogs.push(mapped);
      });
    }

    // PHOTOS
    if (type === "all" || type === "photos") {
      const criteria = buildCriteria(["title", "description", "category"]);
      // public only
      const final = { ...criteria, visibility: "Public" };
      const photos = await PhotoGallery.find(final)
        .select("title description pictures tags createdAt")
        .sort({ createdAt: -1 })
        .skip(type === "photos" ? skip : 0)
        .limit(type === "photos" ? parseInt(limit) : 5)
        .lean();

      results.photos = photos
        .map((p) =>
          toResult(p, {
            type: "photo",
            titleField: "title",
            descField: "description",
            imageField: "pictures",
          })
        )
        .map((item) => {
          // pictures array -> use first url
          if (item.searchImage && typeof item.searchImage !== "string") {
            // in case pictures was mapped
            const pictures = item.pictures || [];
            item.searchImage = pictures.length ? pictures[0].url : "";
          }
          return item;
        });
    }

    // VIDEOS
    if (type === "all" || type === "videos") {
      const criteria = buildCriteria([
        "title",
        "description",
        "videoCreator",
        "category",
      ]);
      const final = { ...criteria, visibility: "Public" };
      const videos = await Video.find(final)
        .select("title description youtubeEmbedUrl tags createdAt")
        .sort({ createdAt: -1 })
        .skip(type === "videos" ? skip : 0)
        .limit(type === "videos" ? parseInt(limit) : 5)
        .lean();

      results.videos = videos.map((v) => {
        const r = toResult(v, {
          type: "video",
          titleField: "title",
          descField: "description",
          imageField: "youtubeEmbedUrl",
        });
        if (v.youtubeEmbedUrl) {
          // attempt to build thumbnail url
          const parts = String(v.youtubeEmbedUrl).split("/").pop();
          r.searchImage = `https://img.youtube.com/vi/${parts}/maxresdefault.jpg`;
        } else r.searchImage = "";
        return r;
      });
    }

    // LIVE
    if (type === "all" || type === "live") {
      const criteria = buildCriteria([
        "title",
        "description",
        "platform",
        "sourceName",
      ]);
      const final = {
        ...criteria,
        adminApproval: true,
        "visibilityRoles.guest": true,
      };
      const live = await LiveCoverage.find(final)
        .select("title description thumbnail tags scheduledStart")
        .sort({ scheduledStart: -1 })
        .skip(type === "live" ? skip : 0)
        .limit(type === "live" ? parseInt(limit) : 5)
        .lean();

      results.liveCoverage = live.map((l) =>
        toResult(l, {
          type: "live",
          titleField: "title",
          descField: "description",
          imageField: "thumbnail",
        })
      );
    }

    // PLAYERS
    if (type === "all" || type === "players") {
      const criteria = buildCriteria(["firstName", "lastName", "nickname"]);
      const players = await Player.find(criteria)
        .select("firstName lastName nickname nationality profilePicture")
        .sort({ createdAt: -1 })
        .skip(type === "players" ? skip : 0)
        .limit(type === "players" ? parseInt(limit) : 5)
        .lean();

      results.players = players.map((p) => {
        const payload = {
          ...p,
          searchTitle: `${p.firstName || ""} ${p.lastName || ""}`.trim(),
          searchDescription: `${p.nickname ? `"${p.nickname}" - ` : ""}${
            p.nationality || ""
          }`,
          searchImage: p.profilePicture || "",
          type: "player",
        };
        return payload;
      });
    }

    // TEAMS
    if (type === "all" || type === "teams") {
      const criteria = buildCriteria(["teamName", "description", "location"]);
      const teams = await Team.find(criteria)
        .select("teamName description location teamLogo")
        .sort({ createdAt: -1 })
        .skip(type === "teams" ? skip : 0)
        .limit(type === "teams" ? parseInt(limit) : 5)
        .lean();

      results.teams = teams.map((t) =>
        toResult(t, {
          type: "team",
          titleField: "teamName",
          descField: "description",
          imageField: "teamLogo",
        })
      );
    }

    // calculate totals
    results.total =
      (results.races?.length || 0) +
      (results.news?.length || 0) +
      (results.blogs?.length || 0) +
      (results.photos?.length || 0) +
      (results.videos?.length || 0) +
      (results.liveCoverage?.length || 0) +
      (results.players?.length || 0) +
      (results.teams?.length || 0);

    if (type !== "all") {
      const flat = [
        ...results.races,
        ...results.news,
        ...results.blogs,
        ...results.photos,
        ...results.videos,
        ...results.liveCoverage,
        ...results.players,
        ...results.teams,
      ].slice(0, parseInt(limit));

      return res.status(200).json({
        success: true,
        results: flat,
        total: flat.length,
        page: parseInt(page),
        limit: parseInt(limit),
        query: q,
        type,
        hasMore: flat.length === parseInt(limit),
      });
    }

    return res.status(200).json({
      success: true,
      results,
      query: q,
      type,
      total: results.total,
    });
  } catch (err) {
    console.error("Universal search error:", err);

    // Different error responses based on error type
    if (err.name === "MongoError" || err.name === "MongooseError") {
      return res.status(500).json({
        success: false,
        message: "Database error occurred",
        error:
          process.env.NODE_ENV === "development"
            ? err.message
            : "Internal server error",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Search failed",
      error:
        process.env.NODE_ENV === "development"
          ? err.message
          : "Internal server error",
    });
  }
};

const getPopularTags = async (req, res) => {
  try {
    const { type = "all", limit = 20 } = req.query;
    const limitN = parseInt(limit);

    const collections = [];

    const aggTagsFor = async (Model, match = {}) => {
      const pipeline = [
        { $match: match },
        { $unwind: "$tags" },
        { $group: { _id: "$tags", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: limitN },
      ];
      const data = await Model.aggregate(pipeline).allowDiskUse(true);
      return data.map((d) => ({ tag: d._id, count: d.count }));
    };

    // collect tags depending on requested type
    if (type === "all" || type === "races") {
      const t = await aggTagsFor(Race, {});
      t.forEach((x) => collections.push({ ...x, source: "race" }));
    }
    if (type === "all" || type === "news" || type === "blogs") {
      const t = await aggTagsFor(NewsAndBlog, { adminApproval: true });
      t.forEach((x) => collections.push({ ...x, source: "news" }));
    }
    if (type === "all" || type === "photos") {
      const t = await aggTagsFor(PhotoGallery, { visibility: "Public" });
      t.forEach((x) => collections.push({ ...x, source: "photo" }));
    }
    if (type === "all" || type === "videos") {
      const t = await aggTagsFor(Video, { visibility: "Public" });
      t.forEach((x) => collections.push({ ...x, source: "video" }));
    }
    if (type === "all" || type === "live") {
      const t = await aggTagsFor(LiveCoverage, { adminApproval: true });
      t.forEach((x) => collections.push({ ...x, source: "live" }));
    }

    // merge counts for same tag
    const map = {};
    collections.forEach((item) => {
      if (!map[item.tag])
        map[item.tag] = { tag: item.tag, count: 0, sources: [] };
      map[item.tag].count += item.count;
      if (!map[item.tag].sources.includes(item.source))
        map[item.tag].sources.push(item.source);
    });

    const popular = Object.values(map)
      .sort((a, b) => b.count - a.count)
      .slice(0, limitN);

    return res.status(200).json({ success: true, tags: popular });
  } catch (err) {
    console.error("Get popular tags error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch tags",
      error: err.message,
    });
  }
};

const getSearchSuggestions = async (req, res) => {
  try {
    const { q = "", limit = 6 } = req.query;
    if (!q || q.trim().length < 2) {
      return res.status(200).json({ success: true, suggestions: [] });
    }
    const lim = Math.min(20, parseInt(limit));
    const searchRegex = new RegExp(q.trim(), "i");
    const suggestions = [];

    // races by name
    const races = await Race.find({ name: searchRegex })
      .select("name")
      .limit(lim)
      .lean();
    races.forEach((r) => suggestions.push({ text: r.name, type: "race" }));

    // news/blog titles
    const news = await NewsAndBlog.find({
      title: searchRegex,
      adminApproval: true,
    })
      .select("title type")
      .limit(lim)
      .lean();
    news.forEach((n) =>
      suggestions.push({
        text: n.title,
        type: (n.type || "news").toLowerCase(),
      })
    );

    // players (first + last + nickname)
    const players = await Player.find({
      $or: [
        { firstName: searchRegex },
        { lastName: searchRegex },
        { nickname: searchRegex },
      ],
    })
      .select("firstName lastName nickname")
      .limit(lim)
      .lean();
    players.forEach((p) => {
      const text =
        `${p.firstName || ""} ${p.lastName || ""}`.trim() +
        (p.nickname ? ` "${p.nickname}"` : "");
      suggestions.push({ text, type: "player" });
    });

    // teams
    const teams = await Team.find({ teamName: searchRegex })
      .select("teamName")
      .limit(lim)
      .lean();
    teams.forEach((t) => suggestions.push({ text: t.teamName, type: "team" }));

    // tags that match query (if any)
    // search popular tags across collections using regex
    const tagMatches = new Set();
    const collectTagMatches = async (Model, match = {}) => {
      const pipeline = [
        { $unwind: "$tags" },
        { $match: { ...match, tags: searchRegex } },
        { $group: { _id: "$tags", count: { $sum: 1 } } },
        { $limit: lim },
      ];
      const r = await Model.aggregate(pipeline).allowDiskUse(true);
      r.forEach((x) => tagMatches.add(x._id));
    };
    await Promise.all([
      collectTagMatches(Race, {}),
      collectTagMatches(NewsAndBlog, { adminApproval: true }),
      collectTagMatches(PhotoGallery, { visibility: "Public" }),
      collectTagMatches(Video, { visibility: "Public" }),
      collectTagMatches(LiveCoverage, { adminApproval: true }),
    ]);
    Array.from(tagMatches)
      .slice(0, lim)
      .forEach((t) => suggestions.push({ text: t, type: "tag" }));

    // dedupe by text+type and limit
    const unique = [];
    const seen = new Set();
    for (const s of suggestions) {
      const key = `${s.text}::${s.type}`;
      if (!seen.has(key) && s.text && s.text.length) {
        unique.push(s);
        seen.add(key);
      }
      if (unique.length >= lim) break;
    }

    return res.status(200).json({ success: true, suggestions: unique });
  } catch (err) {
    console.error("Get search suggestions error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch suggestions",
      error: err.message,
    });
  }
};

export { universalSearch, getPopularTags, getSearchSuggestions };
