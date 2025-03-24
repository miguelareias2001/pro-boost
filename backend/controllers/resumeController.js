const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path'); // Adicionado para usar path.join

const generateResume = (req, res) => {
  const { name, email, phone, experience, education, skills, template } = req.body;

  // Validation
  if (!name || !email || !phone || !experience?.length || !education?.length) {
    return res.status(400).json({
      error: 'Missing required fields: name, email, phone, experience, education',
    });
  }

  try {
    // Create temp directory if it doesn't exist
    const tempDir = path.join(__dirname, 'temp');
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }

    const filename = path.join(tempDir, `resume-${Date.now()}.pdf`);
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const stream = fs.createWriteStream(filename);

    doc.pipe(stream);

    // Header
    doc.font('Helvetica-Bold').fontSize(20).text(name, { align: 'center' });
    doc.font('Helvetica').fontSize(10).text(`${email} | ${phone}`, { align: 'center' });
    doc.moveDown(2);

    // Experience
    doc.fontSize(14).text('Experience', { underline: true });
    experience.slice(0, 3).forEach((exp) => {
      doc.fontSize(12).text(`${exp.title} at ${exp.company} (${exp.dates})`);
      if (exp.description) doc.fontSize(10).text(exp.description, { indent: 20 });
      doc.moveDown();
    });

    // Education
    doc.fontSize(14).text('Education', { underline: true });
    education.slice(0, 2).forEach((edu) => {
      doc.fontSize(12).text(`${edu.institution} - ${edu.degree} (${edu.dates})`);
      doc.moveDown();
    });

    // Skills
    if (skills?.length) {
      doc.fontSize(14).text('Skills', { underline: true });
      doc.fontSize(12).text(skills.join(', '));
    }

    // Template Styling
    if (template === 'modern') {
      doc.fillColor('blue').rect(0, 0, 50, doc.page.height).fill();
      doc.fillColor('black');
    } else if (template === 'classic') {
      doc.font('Times-Roman');
    } else if (template === 'minimalist') {
      // Adicionando suporte explícito para minimalist (limpo, sem extras)
      doc.font('Helvetica');
    }

    doc.end();

    stream.on('finish', () => {
      res.download(filename, (err) => {
        if (err) {
          console.error('Error sending file:', err);
          res.status(500).json({ error: 'Failed to send PDF' });
        }
        try {
          fs.unlinkSync(filename); // Cleanup
        } catch (cleanupError) {
          console.error('Error cleaning up file:', cleanupError);
        }
      });
    });

    stream.on('error', (err) => {
      console.error('Stream error:', err);
      res.status(500).json({ error: 'Failed to generate PDF' });
    });
  } catch (error) {
    console.error('PDF generation error:', error);
    res.status(500).json({ error: 'Internal server error during PDF generation' });
  }
};

module.exports = { generateResume };