#!/usr/bin/env node
// Manual contact import script
// Usage: node import-contacts.js contacts.csv

import fs from 'fs';
import path from 'path';
import { parse } from 'csv-parse/sync';

const GC_API_KEY = process.env.GLOBALCONTROL_API_KEY || '9ee9d1006f37fe14b3b9fe06b15ce39d207e3b61d765914a1b6bc7a2f8030219';
const GC_API_URL = process.env.GLOBALCONTROL_API_URL || 'https://api.globalcontrol.io/api/ai';

// Valid tags
const VALID_TAGS = ['NL-FF newsletter', 'MGM', 'TT4Men'];

// Tag mapping helper
function detectTag(source) {
  const lower = source.toLowerCase();
  if (lower.includes('newsletter') || lower.includes('nl')) return 'NL-FF newsletter';
  if (lower.includes('marriage') || lower.includes('mgm')) return 'MGM';
  if (lower.includes('table') || lower.includes('talk') || lower.includes('men') || lower.includes('tt4')) return 'TT4Men';
  return null;
}

async function importContacts(filePath) {
  console.log(`Importing contacts from: ${filePath}`);

  try {
    const fileContent = fs.readFileSync(filePath, 'utf8');
    const records = parse(fileContent, {
      columns: true,
      skip_empty_lines: true,
      trim: true
    });

    console.log(`Found ${records.length} contacts to import`);

    const results = [];
    for (const record of records) {
      // Auto-detect tag from filename or source column
      const tag = record.tag || record.source || detectTag(filePath) || detectTag(record.source || '');
      
      if (!tag || !VALID_TAGS.includes(tag)) {
        console.warn(`Skipping ${record.email || 'unknown'}: No valid tag detected`);
        continue;
      }

      const contact = {
        email: record.email,
        firstName: record.firstName || record.first_name || record.firstname || record['First Name'] || '',
        lastName: record.lastName || record.last_name || record.lastname || record['Last Name'] || '',
        phone: record.phone || record.phoneNumber || record['Phone Number'] || '',
        tag: tag
      };

      const result = await syncContact(contact);
      results.push(result);
      
      // Rate limiting - 100ms delay between requests
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    const successful = results.filter(r => r.success).length;
    const failed = results.filter(r => !r.success).length;

    console.log(`\n✅ Import complete!`);
    console.log(`   Successful: ${successful}`);
    console.log(`   Failed: ${failed}`);

    // Save results to file
    const resultsPath = path.join(path.dirname(filePath), `import-results-${Date.now()}.json`);
    fs.writeFileSync(resultsPath, JSON.stringify(results, null, 2));
    console.log(`   Results saved to: ${resultsPath}`);

  } catch (error) {
    console.error('Import failed:', error);
    process.exit(1);
  }
}

async function syncContact(contact) {
  try {
    // Get tag ID
    const tagId = await getTagId(contact.tag);
    if (!tagId) {
      throw new Error(`Tag "${contact.tag}" not found`);
    }

    // Fire tag (creates contact if new)
    await fireTag(tagId, contact);

    console.log(`✓ ${contact.email} → ${contact.tag}`);
    return { success: true, email: contact.email, tag: contact.tag };

  } catch (error) {
    console.error(`✗ ${contact.email}: ${error.message}`);
    return { success: false, email: contact.email, error: error.message };
  }
}

async function getTagId(tagName) {
  const response = await fetch(`${GC_API_URL}/tags`, {
    headers: { 'X-API-KEY': GC_API_KEY }
  });

  if (!response.ok) throw new Error('Failed to fetch tags');
  
  const data = await response.json();
  const tag = data.data?.find(t => t.name === tagName);
  return tag?._id;
}

async function fireTag(tagId, contactData) {
  const response = await fetch(`${GC_API_URL}/tags/fire-tag/${tagId}`, {
    method: 'POST',
    headers: {
      'X-API-KEY': GC_API_KEY,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      email: contactData.email,
      firstName: contactData.firstName,
      lastName: contactData.lastName,
      phone: contactData.phone
    })
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(error);
  }

  return response.json();
}

// Main
const filePath = process.argv[2];
if (!filePath) {
  console.log('Usage: node import-contacts.js <csv-file>');
  console.log('');
  console.log('CSV format:');
  console.log('  email,firstName,lastName,phone,tag');
  console.log('');
  console.log('Or auto-detect tag from filename:');
  console.log('  newsletter.csv → NL-FF newsletter tag');
  console.log('  mgm.csv → MGM tag');
  console.log('  tt4men.csv → TT4Men tag');
  process.exit(1);
}

importContacts(filePath);
