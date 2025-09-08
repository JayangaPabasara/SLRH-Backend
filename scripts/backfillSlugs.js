import mongoose from 'mongoose';
import slugify from 'slugify';
import Race from '../models/race.js'; 

async function backfill() {
  await mongoose.connect(process.env.MONGO_URI);
  const races = await Race.find({ slug: { $exists: false } });
  for (const r of races) {
    const base = slugify(r.name || '', { lower: true, strict: true }).slice(0,80);
    r.slug = `${base}-${String(r._id).slice(-6)}`;
    await r.save();
    console.log('updated', r._id);
  }
  process.exit(0);
}
backfill().catch(e => { console.error(e); process.exit(1); });
