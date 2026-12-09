const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../database');
const { calculatePrice } = require('../pricing');

const router = express.Router();

router.post('/', (req, res) => {
  try {
    const {
      name, email, phone, company,
      partL, partW, partH, partWeight,
      cavities, sliders, steelGrade,
      complexity, surfaceFinish,
      partMaterial, annualQuantity,
      country, notes
    } = req.body;

    if (!name || !email || !partL || !partW || !partH) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Invalid email address' });
    }

    const { priceMin, priceMax } = calculatePrice({
      partL: Number(partL), partW: Number(partW), partH: Number(partH),
      cavities: Number(cavities) || 1,
      sliders: sliders || 'none',
      steelGrade: steelGrade || 'P20',
      complexity: complexity || 'medium',
      surfaceFinish: surfaceFinish || 'standard',
      country: country || 'china'
    });

    const id = uuidv4();
    const now = new Date().toISOString();

    db.insertQuote({
      id, created_at: now, updated_at: now,
      name, email,
      phone: phone || null, company: company || null,
      part_l: Number(partL), part_w: Number(partW), part_h: Number(partH),
      part_weight: partWeight ? Number(partWeight) : null,
      cavities: Number(cavities) || 1,
      sliders: sliders || 'none',
      steel_grade: steelGrade || 'P20',
      complexity: complexity || 'medium',
      surface_finish: surfaceFinish || 'standard',
      part_material: partMaterial || null,
      annual_quantity: annualQuantity || null,
      country: country || 'china',
      notes: notes || null,
      price_min: priceMin, price_max: priceMax,
      status: 'new',
      admin_notes: null, assigned_to: null, follow_up_date: null,
      history: []
    });

    res.json({ id, priceMin, priceMax });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

router.post('/estimate', (req, res) => {
  try {
    const { partL, partW, partH, cavities, sliders, steelGrade, complexity, surfaceFinish, country } = req.body;
    if (!partL || !partW || !partH) return res.status(400).json({ error: 'Part dimensions are required' });

    const result = calculatePrice({
      partL: Number(partL), partW: Number(partW), partH: Number(partH),
      cavities: Number(cavities) || 1,
      sliders: sliders || 'none',
      steelGrade: steelGrade || 'P20',
      complexity: complexity || 'medium',
      surfaceFinish: surfaceFinish || 'standard',
      country: country || 'china'
    });
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
