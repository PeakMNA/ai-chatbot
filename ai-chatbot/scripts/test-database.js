#!/usr/bin/env node

// Simple database test script
const { DatabaseManager } = require('../src/lib/database.ts');
const { 
  SessionRepository, 
  MessageRepository, 
  PreferencesRepository 
} = require('../src/services/database.ts');

async function testDatabase() {
  console.log('🧪 Testing AI Chatbot Database...\n');

  try {
    // Initialize database
    console.log('1. Initializing database...');
    const dbManager = DatabaseManager.getInstance();
    
    if (dbManager.isHealthy()) {
      console.log('✅ Database connection healthy');
    } else {
      throw new Error('Database health check failed');
    }

    // Test repositories
    console.log('\n2. Testing repositories...');
    
    const sessionRepo = new SessionRepository();
    const messageRepo = new MessageRepository();
    const prefsRepo = new PreferencesRepository();

    // Create test session
    const session = sessionRepo.createSession('Test Chat Session');
    console.log('✅ Created test session:', session.id);

    // Add test message
    const message = messageRepo.addMessage({
      sessionId: session.id,
      role: 'user',
      content: 'Hello, this is a test message!'
    });
    console.log('✅ Added test message:', message.id);

    // Test preferences
    prefsRepo.setPreference('test_setting', { value: 'test' });
    const testPref = prefsRepo.getPreference('test_setting');
    console.log('✅ Preferences working:', testPref);

    // Get session with messages
    const fullSession = sessionRepo.getSession(session.id);
    console.log('✅ Retrieved session with messages:', fullSession?.messages.length);

    // Clean up test data
    messageRepo.deleteMessage(message.id);
    sessionRepo.deleteSession(session.id);
    prefsRepo.deletePreference('test_setting');
    console.log('✅ Cleaned up test data');

    // Show database stats
    const stats = dbManager.getStats();
    console.log('\n3. Database Statistics:');
    console.log(`   Sessions: ${stats.sessions}`);
    console.log(`   Messages: ${stats.messages}`);
    console.log(`   Models: ${stats.models}`);
    console.log(`   Metrics: ${stats.metrics}`);
    console.log(`   Preferences: ${stats.preferences}`);
    console.log(`   DB Size: ${(stats.dbSize / 1024).toFixed(2)} KB`);

    console.log('\n🎉 All database tests passed!');

  } catch (error) {
    console.error('\n❌ Database test failed:', error.message);
    process.exit(1);
  }
}

// Run tests if script is executed directly
if (require.main === module) {
  testDatabase();
}

module.exports = { testDatabase };