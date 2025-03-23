const generateSignature = (req, res) => {
    const { name, title, company, phone, email, links, style } = req.body;
  
    // Validation
    if (!name || !title || !company || !phone || !email) {
      return res.status(400).json({ error: 'Missing required fields: name, title, company, phone, email' });
    }
  
    const html = `
      <div style="font-family: Arial; ${style === 'highlight' ? 'background: #f0f0f0; padding: 10px;' : ''}">
        <strong>${name}</strong><br>
        ${title} at ${company}<br>
        ${phone} | ${email}<br>
        ${links?.length ? links.map(link => `<a href="${link}">${link}</a>`).join(' | ') : ''}
      </div>
    `;
  
    res.json({ html });
  };
  
  module.exports = { generateSignature };