// Global Control Contact Sync Webhook
// Receives contact data and syncs to Global Control with auto-tagging

const GC_API_KEY = process.env.GLOBALCONTROL_API_KEY || '9ee9d1006f37fe14b3b9fe06b15ce39d207e3b61d765914a1b6bc7a2f8030219';
const GC_API_URL = process.env.GLOBALCONTROL_API_URL || 'https://api.globalcontrol.io/api/ai';

// Valid tags for Fatherhood Foundation
const VALID_TAGS = ['NL-FF newsletter', 'MGM', 'TT4Men'];

export default async function handler(req, res) {
  // Enable CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { email, firstName, lastName, phone, tag, contacts } = req.body;

    // Handle batch sync
    if (contacts && Array.isArray(contacts)) {
      const results = await Promise.all(
        contacts.map(contact => syncContact(contact))
      );
      return res.status(200).json({
        success: true,
        message: `Synced ${results.length} contacts`,
        results
      });
    }

    // Handle single contact
    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }

    if (!tag || !VALID_TAGS.includes(tag)) {
      return res.status(400).json({
        error: `Tag must be one of: ${VALID_TAGS.join(', ')}`
      });
    }

    const result = await syncContact({ email, firstName, lastName, phone, tag });
    return res.status(200).json(result);

  } catch (error) {
    console.error('Sync error:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Internal server error'
    });
  }
}

async function syncContact(contact) {
  const { email, firstName, lastName, phone, tag } = contact;

  try {
    // Step 1: Get tag ID from tag name
    const tagId = await getTagId(tag);
    if (!tagId) {
      throw new Error(`Tag "${tag}" not found in Global Control`);
    }

    // Step 2: Build contact data
    const contactData = {
      email: email.toLowerCase().trim(),
      firstName: firstName || '',
      lastName: lastName || '',
      phone: phone || ''
    };

    // Step 3: Fire tag (creates contact if doesn't exist)
    const result = await fireTag(tagId, contactData);

    return {
      success: true,
      email: contactData.email,
      tag: tag,
      tagId: tagId,
      message: 'Contact synced and tagged'
    };

  } catch (error) {
    console.error(`Failed to sync ${email}:`, error);
    return {
      success: false,
      email: email,
      tag: tag,
      error: error.message
    };
  }
}

async function getTagId(tagName) {
  try {
    const response = await fetch(`${GC_API_URL}/tags`, {
      method: 'GET',
      headers: {
        'X-API-KEY': GC_API_KEY,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch tags: ${response.status}`);
    }

    const data = await response.json();
    
    if (!data.data || !Array.isArray(data.data)) {
      throw new Error('Invalid tags response format');
    }

    const tag = data.data.find(t => t.name === tagName);
    return tag ? tag._id : null;

  } catch (error) {
    console.error('Error fetching tags:', error);
    throw error;
  }
}

async function fireTag(tagId, contactData) {
  try {
    const response = await fetch(`${GC_API_URL}/tags/fire-tag/${tagId}`, {
      method: 'POST',
      headers: {
        'X-API-KEY': GC_API_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(contactData)
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Failed to fire tag: ${response.status} - ${errorText}`);
    }

    return await response.json();

  } catch (error) {
    console.error('Error firing tag:', error);
    throw error;
  }
}
