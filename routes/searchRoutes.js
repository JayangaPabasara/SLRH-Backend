import express from 'express';
import { universalSearch, getPopularTags, getSearchSuggestions } from '../controllers/searchController.js';

const searchRouter = express.Router();

// Universal search endpoint
searchRouter.get('/', universalSearch);

// Get popular tags
searchRouter.get('/tags/popular', getPopularTags);

// Get search suggestions/autocomplete
searchRouter.get('/suggestions', getSearchSuggestions);

export default searchRouter;