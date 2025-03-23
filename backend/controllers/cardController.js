const puppeteer = require('puppeteer');

const generateCard = async (req, res) => {
  const { name, title, company, phone, email, links, design } = req.body;

  // Validation
  if (!name || !title || !company || !phone || !email) {
    return res.status(400).json({ error: 'Missing required fields: name, title, company, phone, email' });
  }

  const browser = await puppeteer.launch({ headless: true });
  const page = await browser.newPage();
  await page.setViewport({ width: 1050, height: 600 }); // 3.5x2in at 300 DPI

  const htmlContent = `
    <html>
      <body style="font-family: Arial; padding: 20px; width: 3.5in; height: 2in;">
        <h1>${name}</h1>
        <p>${title} at ${company}</p>
        <p>${phone} | ${email}</p>
        ${links?.length ? `<p>${links.join(' | ')}</p>` : ''}
      </body>
    </html>
  `;
  await page.setContent(htmlContent);

  const filename = `card-${Date.now()}.png`;
  await page.screenshot({ path: filename, fullPage: true });
  await browser.close();

  res.download(filename, () => fs.unlinkSync(filename));
};

module.exports = { generateCard };