const express = require('express');
const router = express.Router();
const { generateCard } = require('../controllers/cardController');

router.post('/', generateCard);

module.exports = router;