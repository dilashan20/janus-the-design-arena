/* =========================================================
   JANUS CHAT — FIRESTORE STORAGE ADAPTER
   Add as a NEW .gs file in the existing Apps Script project.
   Does not alter JANUS account, application, voting or admin data.
   Legacy Chat sheets are retained for rollback and migration.
   ========================================================= */

var JANUS_FS_CHAT = {
  PROJECT_ID: 'janus-web-app',
  DATABASE_ID: '(default)',
  ROOT: 'https://firestore.googleapis.com/v1/projects/janus-web-app/databases/(default)/documents',
  MAX_MESSAGE_LENGTH: 4000,
  MAX_GROUP_MEMBERS: 50,
  PAGE_SIZE: 50
};

function janusFsChatCall_(method, path, body) {
  var options = {
    method: method,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    muteHttpExceptions: true
  };
  if (body !== undefined) {
    options.contentType = 'application/json';
    options.payload = JSON.stringify(body);
  }
  // Firestore RPC methods use a colon directly after /documents (e.g. documents:commit).
  var url = JANUS_FS_CHAT.ROOT + (String(path).charAt(0) === ':' ? path : '/' + path);
  var response = UrlFetchApp.fetch(url, options);
  var status = response.getResponseCode();
  var raw = response.getContentText();
  if (status === 404 && method === 'get') return null;
  var parsed = {};
  try { parsed = raw ? JSON.parse(raw) : {}; } catch (ignored) {}
  if (status < 200 || status >= 300) {
    var message = parsed.error && parsed.error.message ? parsed.error.message : raw;
    throw new Error('Firestore HTTP ' + status + ': ' + String(message).substring(0, 500));
  }
  return parsed;
}

function janusFsChatEncodeValue_(value) {
  if (value === null || value === undefined) return { nullValue: null };
  if (value instanceof Date) return { timestampValue: value.toISOString() };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') return Number.isInteger(value)
    ? { integerValue: String(value) } : { doubleValue: value };
  return { stringValue: String(value) };
}

function janusFsChatEncodeFields_(object) {
  var fields = {};
  Object.keys(object).forEach(function(key) {
    fields[key] = janusFsChatEncodeValue_(object[key]);
  });
  return fields;
}

function janusFsChatDecodeValue_(value) {
  if (!value) return null;
  if (Object.prototype.hasOwnProperty.call(value, 'stringValue')) return value.stringValue;
  if (Object.prototype.hasOwnProperty.call(value, 'integerValue')) return Number(value.integerValue);
  if (Object.prototype.hasOwnProperty.call(value, 'doubleValue')) return Number(value.doubleValue);
  if (Object.prototype.hasOwnProperty.call(value, 'booleanValue')) return value.booleanValue;
  if (Object.prototype.hasOwnProperty.call(value, 'timestampValue')) return value.timestampValue;
  if (Object.prototype.hasOwnProperty.call(value, 'nullValue')) return null;
  return null;
}

function janusFsChatDecodeDoc_(doc) {
  if (!doc) return null;
  var result = {};
  Object.keys(doc.fields || {}).forEach(function(key) {
    result[key] = janusFsChatDecodeValue_(doc.fields[key]);
  });
  result._name = doc.name || '';
  return result;
}

function janusFsChatGet_(path) {
  return janusFsChatDecodeDoc_(janusFsChatCall_('get', path));
}

function janusFsChatList_(path) {
  var result = janusFsChatCall_('get', path + '?pageSize=1000');
  return (result && result.documents ? result.documents : []).map(janusFsChatDecodeDoc_);
}

function janusFsChatCommit_(writes) {
  if (!writes || !writes.length) return;
  for (var i = 0; i < writes.length; i += 400) {
    janusFsChatCall_('post', ':commit', { writes: writes.slice(i, i + 400) });
  }
}

function janusFsChatWrite_(path, object) {
  var name = 'projects/' + JANUS_FS_CHAT.PROJECT_ID + '/databases/' +
    JANUS_FS_CHAT.DATABASE_ID + '/documents/' + path;
  janusFsChatCommit_([{ update: { name: name, fields: janusFsChatEncodeFields_(object) } }]);
}

function janusFsChatPatch_(path, object) {
  var name = 'projects/' + JANUS_FS_CHAT.PROJECT_ID + '/databases/' +
    JANUS_FS_CHAT.DATABASE_ID + '/documents/' + path;
  var fields = janusFsChatEncodeFields_(object);
  janusFsChatCommit_([{
    update: { name: name, fields: fields },
    updateMask: { fieldPaths: Object.keys(fields) }
  }]);
}

function janusFsChatHash_(email) {
  return janusTokenHash_(String(email || '').trim().toLowerCase());
}

function janusFsChatConvPath_(id) {
  return 'chatConversations/' + encodeURIComponent(String(id));
}

function janusFsChatMemberPath_(id, email) {
  return janusFsChatConvPath_(id) + '/members/' + janusFsChatHash_(email);
}

function janusFsChatMessagesPath_(id) {
  return janusFsChatConvPath_(id) + '/messages';
}

function janusFsChatMessagePath_(id, messageId) {
  return janusFsChatMessagesPath_(id) + '/' + encodeURIComponent(String(messageId));
}

function janusFsChatUserItemsPath_(email) {
  return 'chatUserConversations/' + janusFsChatHash_(email) + '/items';
}

function janusFsChatUserItemPath_(email, id) {
  return janusFsChatUserItemsPath_(email) + '/' + encodeURIComponent(String(id));
}

function janusFsChatDate_(value) {
  var date = value instanceof Date ? value : new Date(value || Date.now());
  return isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
}

function janusFsChatDateMs_(value) {
  if (!value) return 0;
  var date = new Date(value);
  return isNaN(date.getTime()) ? 0 : date.getTime();
}

function janusFsChatMembers_(conversationId) {
  return janusFsChatList_(janusFsChatConvPath_(conversationId) + '/members');
}

function janusFsChatRequireMembership_(conversationId, email) {
  var member = janusFsChatGet_(janusFsChatMemberPath_(conversationId, email));
  if (!member || String(member.email || '').toLowerCase() !== String(email).toLowerCase() ||
      member.isActive === false) {
    throw new Error('You do not have access to this conversation.');
  }
  var conversation = janusFsChatGet_(janusFsChatConvPath_(conversationId));
  if (!conversation || String(conversation.status || 'ACTIVE') !== 'ACTIVE') {
    throw new Error('Conversation not found or inactive.');
  }
  return { member: member, conversation: conversation, members: janusFsChatMembers_(conversationId) };
}

function janusFsChatMemberRecord_(conversationId, account, role, joinedAt) {
  return {
    conversationId: conversationId,
    email: String(account.email || '').toLowerCase(),
    displayName: cleanText_(account.displayName || account.email || '', 100),
    joinedAt: janusFsChatDate_(joinedAt || new Date()),
    lastReadAt: '',
    role: role || 'MEMBER',
    isActive: true
  };
}

function janusFsChatIndexRecord_(conversation, member) {
  return {
    conversationId: conversation.conversationId,
    pairKey: conversation.pairKey || '',
    type: conversation.type,
    title: conversation.title || '',
    lastMessageAt: conversation.lastMessageAt || conversation.createdAt,
    lastMessagePreview: conversation.lastMessagePreview || ''
  };
}

/* Search remains on the existing JANUS Accounts sheet.
   It contains account-directory data, not chat messages. */

function janusFsChatListConversations_(request) {
  var identity = janusChatIdentity_(request);
  var indexes = janusFsChatList_(janusFsChatUserItemsPath_(identity.email));
  var result = [];
  indexes.forEach(function(index) {
    var conversation = janusFsChatGet_(janusFsChatConvPath_(index.conversationId));
    if (!conversation || String(conversation.status || 'ACTIVE') !== 'ACTIVE') return;
    var access;
    try { access = janusFsChatRequireMembership_(index.conversationId, identity.email); }
    catch (ignored) { return; }
    var members = access.members.filter(function(member) { return member.isActive !== false; });
    var myMember = access.member;
    var messages = janusFsChatList_(janusFsChatMessagesPath_(index.conversationId));
    var lastRead = janusFsChatDateMs_(myMember.lastReadAt);
    var unread = messages.filter(function(message) {
      return String(message.status || 'SENT') !== 'DELETED' &&
        String(message.senderEmail || '').toLowerCase() !== identity.email &&
        janusFsChatDateMs_(message.createdAt) > lastRead;
    }).length;
    result.push({
      conversationId: String(conversation.conversationId),
      type: String(conversation.type || 'PRIVATE'),
      title: String(conversation.title || ''),
      lastMessageAt: conversation.lastMessageAt || conversation.createdAt,
      lastMessagePreview: String(conversation.lastMessagePreview || ''),
      unreadCount: unread,
      members: members.map(function(member) {
        return {
          email: String(member.email || ''),
          displayName: String(member.displayName || member.email || ''),
          role: String(member.role || 'MEMBER'),
          isOnline: janusChatIsOnline_(member.email)
        };
      }),
      myLastReadAt: myMember.lastReadAt || ''
    });
  });
  result.sort(function(a, b) {
    return janusFsChatDateMs_(b.lastMessageAt) - janusFsChatDateMs_(a.lastMessageAt);
  });
  return { success: true, conversations: result };
}

function janusFsChatCreatePrivate_(request) {
  var identity = janusChatIdentity_(request);
  var targetEmail = String(request.targetEmail || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail) || targetEmail === identity.email) {
    throw new Error('Choose another valid JANUS member.');
  }
  var target = janusChatAccountByEmail_(targetEmail);
  if (!target) throw new Error('That active JANUS member could not be found.');
  var pairKey = [identity.email, targetEmail].sort().join('|');
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var existingItems = janusFsChatList_(janusFsChatUserItemsPath_(identity.email));
    for (var i = 0; i < existingItems.length; i++) {
      if (existingItems[i].pairKey === pairKey) {
        var existing = janusFsChatGet_(janusFsChatConvPath_(existingItems[i].conversationId));
        if (existing && String(existing.status || 'ACTIVE') === 'ACTIVE') {
          return { success: true, conversationId: existing.conversationId, existing: true };
        }
      }
    }
    var now = new Date().toISOString();
    var id = janusChatId_('DM');
    var conversation = {
      conversationId: id, type: 'PRIVATE', title: '', pairKey: pairKey,
      createdBy: identity.email, createdAt: now, lastMessageAt: now,
      lastMessagePreview: '', status: 'ACTIVE'
    };
    var members = [
      janusFsChatMemberRecord_(id, identity, 'MEMBER', now),
      janusFsChatMemberRecord_(id, target, 'MEMBER', now)
    ];
    var writes = [];
    function add(path, record) {
      writes.push({ update: {
        name: 'projects/' + JANUS_FS_CHAT.PROJECT_ID + '/databases/' +
          JANUS_FS_CHAT.DATABASE_ID + '/documents/' + path,
        fields: janusFsChatEncodeFields_(record)
      } });
    }
    add(janusFsChatConvPath_(id), conversation);
    members.forEach(function(member) {
      add(janusFsChatMemberPath_(id, member.email), member);
      add(janusFsChatUserItemPath_(member.email, id), janusFsChatIndexRecord_(conversation, member));
    });
    janusFsChatCommit_(writes);
    return { success: true, conversationId: id, existing: false };
  } finally { lock.releaseLock(); }
}

function janusFsChatCreateGroup_(request) {
  var identity = janusChatIdentity_(request);
  var title = String(request.title || '').trim();
  if (!title || title.length > 80) throw new Error('Group name must be between 1 and 80 characters.');
  var raw = Array.isArray(request.memberEmails) ? request.memberEmails : [];
  var emails = raw.map(function(value) { return String(value || '').trim().toLowerCase(); });
  emails.push(identity.email);
  emails = emails.filter(function(value, index, all) { return value && all.indexOf(value) === index; });
  if (emails.length < 3) throw new Error('A group chat needs at least 3 members, including you.');
  if (emails.length > JANUS_FS_CHAT.MAX_GROUP_MEMBERS) throw new Error('A group can have at most 50 members.');
  var accounts = emails.map(function(email) {
    var account = email === identity.email
      ? { email: identity.email, displayName: identity.displayName }
      : janusChatAccountByEmail_(email);
    if (!account) throw new Error('One or more selected members are not active JANUS accounts.');
    return account;
  });
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var id = janusChatId_('GRP');
    var now = new Date().toISOString();
    var conversation = {
      conversationId: id, type: 'GROUP', title: cleanText_(title, 80), pairKey: '',
      createdBy: identity.email, createdAt: now, lastMessageAt: now,
      lastMessagePreview: '', status: 'ACTIVE'
    };
    var writes = [];
    function add(path, record) {
      writes.push({ update: {
        name: 'projects/' + JANUS_FS_CHAT.PROJECT_ID + '/databases/' +
          JANUS_FS_CHAT.DATABASE_ID + '/documents/' + path,
        fields: janusFsChatEncodeFields_(record)
      } });
    }
    add(janusFsChatConvPath_(id), conversation);
    accounts.forEach(function(account) {
      var member = janusFsChatMemberRecord_(id, account,
        account.email === identity.email ? 'OWNER' : 'MEMBER', now);
      add(janusFsChatMemberPath_(id, member.email), member);
      add(janusFsChatUserItemPath_(member.email, id), janusFsChatIndexRecord_(conversation, member));
    });
    janusFsChatCommit_(writes);
    return { success: true, conversationId: id, members: accounts.length };
  } finally { lock.releaseLock(); }
}

function janusFsChatGetMessages_(request) {
  var identity = janusChatIdentity_(request);
  var id = String(request.conversationId || '').trim();
  if (!id) throw new Error('Conversation ID is required.');
  var access = janusFsChatRequireMembership_(id, identity.email);
  var after = String(request.after || '').trim();
  var rows;
  if (after) {
    if (after.length > 40 || isNaN(new Date(after).getTime())) {
      throw new Error('Invalid message sync cursor.');
    }
    // Query only messages at or after the last seen timestamp. The client
    // deduplicates by messageId, so equal-timestamp messages are not missed.
    var queryResult = janusFsChatCall_(
      'post',
      janusFsChatConvPath_(id) + ':runQuery',
      {
        structuredQuery: {
          from: [{ collectionId: 'messages' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'createdAt' },
              op: 'GREATER_THAN_OR_EQUAL',
              value: { stringValue: after }
            }
          },
          orderBy: [
            { field: { fieldPath: 'createdAt' }, direction: 'ASCENDING' }
          ],
          limit: 100
        }
      }
    );
    rows = (Array.isArray(queryResult) ? queryResult : [])
      .map(function(item) { return item && item.document ? janusFsChatDecodeDoc_(item.document) : null; })
      .filter(function(message) {
        return message && String(message.status || 'SENT') !== 'DELETED';
      });
  } else {
    rows = janusFsChatList_(janusFsChatMessagesPath_(id)).filter(function(message) {
      return String(message.status || 'SENT') !== 'DELETED';
    });
    rows.sort(function(a, b) {
      return janusFsChatDateMs_(a.createdAt) - janusFsChatDateMs_(b.createdAt);
    });
  }
  var limit = Math.max(1, Math.min(100, Number(request.limit) || JANUS_FS_CHAT.PAGE_SIZE));
  var before = request.before ? janusFsChatDateMs_(request.before) : Infinity;
  rows = rows.filter(function(message) { return janusFsChatDateMs_(message.createdAt) < before; });
  var hasMore = rows.length > limit;
  rows = rows.slice(Math.max(0, rows.length - limit));
  var members = access.members.filter(function(member) { return member.isActive !== false; });
  var messages = rows.map(function(message) {
    var sentAt = janusFsChatDateMs_(message.createdAt);
    var readBy = members.filter(function(member) {
      return String(member.email).toLowerCase() !== String(message.senderEmail).toLowerCase() &&
        member.lastReadAt && janusFsChatDateMs_(member.lastReadAt) >= sentAt;
    }).map(function(member) { return String(member.email); });
    return {
      messageId: String(message.messageId),
      senderEmail: String(message.senderEmail),
      senderName: String(message.senderName),
      message: String(message.message),
      createdAt: janusFsChatDate_(message.createdAt),
      readBy: readBy
    };
  });
  return {
    success: true, conversationId: id, messages: messages, hasMore: hasMore,
    members: members.map(function(member) {
      return {
        email: String(member.email), displayName: String(member.displayName || member.email),
        lastReadAt: member.lastReadAt || '', isOnline: janusChatIsOnline_(member.email)
      };
    })
  };
}

function janusFsChatSendMessage_(request) {
  var identity = janusChatIdentity_(request);
  var id = String(request.conversationId || '').trim();
  var message = String(request.message || '').trim();
  if (!id) throw new Error('Conversation ID is required.');
  if (!message || message.length > JANUS_FS_CHAT.MAX_MESSAGE_LENGTH) {
    throw new Error('Message must be between 1 and 4000 characters.');
  }
  var access = janusFsChatRequireMembership_(id, identity.email);
  var safeMessage = cleanText_(message, JANUS_FS_CHAT.MAX_MESSAGE_LENGTH);
  var now = new Date().toISOString();
  var messageId = janusChatId_('MSG');
  var messageRecord = {
    messageId: messageId, conversationId: id, senderEmail: identity.email,
    senderName: cleanText_(identity.displayName, 100), message: safeMessage,
    createdAt: now, status: 'SENT'
  };
  var writes = [{
    update: {
      name: 'projects/' + JANUS_FS_CHAT.PROJECT_ID + '/databases/' +
        JANUS_FS_CHAT.DATABASE_ID + '/documents/' + janusFsChatMessagePath_(id, messageId),
      fields: janusFsChatEncodeFields_(messageRecord)
    }
  }];
  var convName = 'projects/' + JANUS_FS_CHAT.PROJECT_ID + '/databases/' +
    JANUS_FS_CHAT.DATABASE_ID + '/documents/' + janusFsChatConvPath_(id);
  writes.push({
    update: {
      name: convName,
      fields: janusFsChatEncodeFields_({
        lastMessageAt: now, lastMessagePreview: safeMessage.substring(0, 160)
      })
    },
    updateMask: { fieldPaths: ['lastMessageAt', 'lastMessagePreview'] }
  });
  access.members.filter(function(member) { return member.isActive !== false; }).forEach(function(member) {
    var path = janusFsChatUserItemPath_(member.email, id);
    var name = 'projects/' + JANUS_FS_CHAT.PROJECT_ID + '/databases/' +
      JANUS_FS_CHAT.DATABASE_ID + '/documents/' + path;
    writes.push({
      update: {
        name: name,
        fields: janusFsChatEncodeFields_({
          lastMessageAt: now, lastMessagePreview: safeMessage.substring(0, 160)
        })
      },
      updateMask: { fieldPaths: ['lastMessageAt', 'lastMessagePreview'] }
    });
  });
  janusFsChatCommit_(writes);
  return { success: true, messageId: messageId, createdAt: now };
}

function janusFsChatMarkRead_(request) {
  var identity = janusChatIdentity_(request);
  var id = String(request.conversationId || '').trim();
  if (!id) throw new Error('Conversation ID is required.');
  janusFsChatRequireMembership_(id, identity.email);
  var now = new Date().toISOString();
  janusFsChatPatch_(janusFsChatMemberPath_(id, identity.email), { lastReadAt: now });
  return { success: true, lastReadAt: now };
}

/* Run once before routing chat actions to Firestore.
   This copies the legacy Sheets data; it NEVER deletes or edits the Sheets. */
function migrateJanusChatSheetsToFirestore() {
  var conversations = janusChatRows_(janusChatEnsureSheet_(
    JANUS_CHAT_CONFIG.CONVERSATIONS_SHEET, JANUS_CHAT_CONVERSATION_HEADERS));
  var members = janusChatRows_(janusChatEnsureSheet_(
    JANUS_CHAT_CONFIG.MEMBERS_SHEET, JANUS_CHAT_MEMBER_HEADERS));
  var messages = janusChatRows_(janusChatEnsureSheet_(
    JANUS_CHAT_CONFIG.MESSAGES_SHEET, JANUS_CHAT_MESSAGE_HEADERS));
  var writes = [];
  var counts = { conversations: 0, members: 0, messages: 0, indexDocuments: 0 };
  function add(path, record) {
    writes.push({
      update: {
        name: 'projects/' + JANUS_FS_CHAT.PROJECT_ID + '/databases/' +
          JANUS_FS_CHAT.DATABASE_ID + '/documents/' + path,
        fields: janusFsChatEncodeFields_(record)
      }
    });
  }
  conversations.forEach(function(row) {
    var id = String(row['Conversation ID'] || '');
    if (!id) return;
    var createdAt = janusFsChatDate_(row['Created At']);
    var conversation = {
      conversationId: id, type: String(row.Type || 'PRIVATE'), title: String(row.Title || ''),
      pairKey: String(row['Pair Key'] || ''), createdBy: String(row['Created By'] || ''),
      createdAt: createdAt, lastMessageAt: janusFsChatDate_(row['Last Message At'] || createdAt),
      lastMessagePreview: String(row['Last Message Preview'] || ''),
      status: String(row.Status || 'ACTIVE')
    };
    add(janusFsChatConvPath_(id), conversation);
    counts.conversations++;
  });
  members.forEach(function(row) {
    var id = String(row['Conversation ID'] || '');
    var email = String(row.Email || '').toLowerCase();
    if (!id || !email) return;
    var member = {
      conversationId: id, email: email, displayName: String(row['Display Name'] || email),
      joinedAt: janusFsChatDate_(row['Joined At']), lastReadAt: row['Last Read At'] ? janusFsChatDate_(row['Last Read At']) : '',
      role: String(row.Role || 'MEMBER'),
      isActive: String(row['Is Active']).toUpperCase() !== 'FALSE'
    };
    add(janusFsChatMemberPath_(id, email), member);
    counts.members++;
    var parent = conversations.filter(function(item) {
      return String(item['Conversation ID']) === id;
    })[0];
    if (parent) {
      var indexRecord = {
        conversationId: id, pairKey: String(parent['Pair Key'] || ''),
        type: String(parent.Type || 'PRIVATE'), title: String(parent.Title || ''),
        lastMessageAt: janusFsChatDate_(parent['Last Message At'] || parent['Created At']),
        lastMessagePreview: String(parent['Last Message Preview'] || '')
      };
      add(janusFsChatUserItemPath_(email, id), indexRecord);
      counts.indexDocuments++;
    }
  });
  messages.forEach(function(row) {
    var id = String(row['Conversation ID'] || '');
    var messageId = String(row['Message ID'] || '');
    if (!id || !messageId) return;
    add(janusFsChatMessagePath_(id, messageId), {
      messageId: messageId, conversationId: id,
      senderEmail: String(row['Sender Email'] || '').toLowerCase(),
      senderName: String(row['Sender Name'] || ''),
      message: String(row.Message || ''),
      createdAt: janusFsChatDate_(row['Created At']),
      status: String(row.Status || 'SENT')
    });
    counts.messages++;
  });
  janusFsChatCommit_(writes);
  var result = { success: true, copied: counts, sheetsPreserved: true };
  janusLog_('Chat Sheets copied to Firestore', result);
  return result;
}

/* Read-only check; does not create or modify any Firestore documents. */
function testJanusFirestoreChatCollections() {
  var result = {
    conversations: janusFsChatList_('chatConversations').length,
    currentProject: JANUS_FS_CHAT.PROJECT_ID,
    status: 'SUCCESS'
  };
  janusLog_('Firestore chat collection test', result);
  return result;
}
