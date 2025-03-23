const express = require('express');
const router = express.Router();
const { generateSignature } = require('../controllers/signatureController');

router.post('/', generateSignature);

module.exports = router;