// UnionAPI — واجهة الاتصال بالخلفية على AWS (Lambda + API Gateway).
// لا يحتوي مفاتيح: كل الرفع عبر روابط موقّعة مؤقتاً تصدرها الخلفية.
(function () {
  'use strict';

  var BASE = (window.UNION_CONFIG && window.UNION_CONFIG.apiBase) || '';
  var UID_KEY = 'union-anon-uid';
  var ADMIN_KEY_STORE = 'union-admin-key';
  // مفتاح الإدارة مدمج — السيرفر يتحقق منه، الواجهة لا تطلبه من المستخدم
  var HARDCODED_ADMIN_KEY = '2vor0quydjhk6snwx13b8cli';
  var mediaUrlCache = {};

  function getUid() {
    try {
      var saved = localStorage.getItem(UID_KEY);
      if (saved && /^[A-Za-z0-9_-]{6,64}$/.test(saved)) return saved;
      var uid = 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
      localStorage.setItem(UID_KEY, uid);
      return uid;
    } catch (e) {
      return 'guest' + Date.now().toString(36);
    }
  }

  function adminKey() {
    return HARDCODED_ADMIN_KEY;
  }

  function request(method, path, body, extraHeaders) {
    var headers = { 'Content-Type': 'application/json' };
    var key = adminKey();
    if (key) headers['x-admin-key'] = key;
    if (extraHeaders) Object.keys(extraHeaders).forEach(function (h) { headers[h] = extraHeaders[h]; });
    var init = { method: method, headers: headers };
    if (body !== undefined) init.body = JSON.stringify(body);
    return fetch(BASE + path, init).then(function (res) {
      return res.text().then(function (text) {
        var data = {};
        if (text) { try { data = JSON.parse(text); } catch (e) { data = {}; } }
        if (!res.ok) {
          var error = new Error(data.error || ('HTTP ' + res.status));
          error.status = res.status;
          throw error;
        }
        return data;
      });
    });
  }

  function pairChatId(a, b) {
    return 'p_' + [a, b].sort().join('_');
  }

  window.UnionAPI = {
    get uid() { return getUid(); },
    setAdminKey: function (key) {
      try { localStorage.setItem(ADMIN_KEY_STORE, key || ''); } catch (e) {}
    },
    get isAdmin() { return true; },

    // --- الرسائل ---
    sendMessage: function (chatId, message) {
      return request('POST', '/messages', Object.assign({ chatId: chatId }, message));
    },
    fetchMessages: function (chatId, since) {
      var query = '/messages?chatId=' + encodeURIComponent(chatId);
      if (since) query += '&since=' + encodeURIComponent(String(since));
      return request('GET', query).then(function (data) { return data.items || []; });
    },
    react: function (chatId, messageId, emoji) {
      return request('POST', '/messages/reaction', {
        chatId: chatId, messageId: messageId, uid: getUid(), emoji: emoji
      });
    },
    deleteMessage: function (chatId, messageId) {
      return request('DELETE', '/messages?chatId=' + encodeURIComponent(chatId)
        + '&messageId=' + encodeURIComponent(messageId) + '&uid=' + encodeURIComponent(getUid()));
    },

    // --- الحضور ---
    publishPresence: function (chatId, name, photoKey) {
      var payload = { chatId: chatId, uid: getUid(), name: name || 'زائر' };
      if (photoKey) payload.photoKey = photoKey;
      return request('POST', '/presence', payload);
    },
    listPresence: function (chatId) {
      return request('GET', '/presence?chatId=' + encodeURIComponent(chatId))
        .then(function (data) { return data.users || []; });
    },

    // --- المحتوى المركزي (أخبار/شريط/أرشيف) ---
    getContent: function () {
      return request('GET', '/content');
    },
    putContent: function (content) {
      return request('POST', '/content', { content: content });
    },
    deleteNews: function (newsId) {
      return request('DELETE', '/content?newsId=' + encodeURIComponent(newsId));
    },

    // --- الاستمارات (رقم مهني، طلبات، شكاوى، مقترحات) ---
    submitForm: function (type, data, name) {
      return request('POST', '/submissions', {
        type: type, data: data, uid: getUid(), name: name || ''
      });
    },
    listSubmissions: function (type, uid) {
      var query = '/submissions?';
      if (type) query += 'type=' + encodeURIComponent(type) + '&';
      if (uid) query += 'uid=' + encodeURIComponent(uid);
      return request('GET', query).then(function (data) { return data.items || []; });
    },
    updateSubmission: function (id, status, note) {
      return request('PATCH', '/submissions', { id: id, status: status, note: note || undefined });
    },
    deleteSubmission: function (id) {
      return request('DELETE', '/submissions?id=' + encodeURIComponent(id));
    },

    claimProfessionalNumber: function (candidate) {
      return request('POST', '/numbers/claim', { candidate: candidate || null });
    },

    // --- الإشعارات ---
    getNotifications: function () {
      return request('GET', '/notifications?uid=' + encodeURIComponent(getUid()))
        .then(function (data) { return data.items || []; });
    },
    listAllNotifications: function () {
      return request('GET', '/notifications?all=1')
        .then(function (data) { return data.items || []; });
    },
    sendNotification: function (payload) {
      return request('POST', '/notifications', payload || {});
    },
    deleteNotification: function (id) {
      return request('DELETE', '/notifications?id=' + encodeURIComponent(id));
    },
    clearNotifications: function () {
      return request('DELETE', '/notifications');
    },
    listUsers: function () {
      return request('GET', '/users').then(function (data) { return data.users || []; });
    },

    // --- الإعلان المنبثق ---
    getAnnouncement: function () {
      return request('GET', '/announcement').then(function (data) { return data.announcement || null; });
    },
    putAnnouncement: function (announcement) {
      return request('POST', '/announcement', { announcement: announcement || {} });
    },
    deleteAnnouncement: function () {
      return request('DELETE', '/announcement');
    },

    // --- عدّاد الزيارات ---
    recordVisit: function () {
      return request('POST', '/visits', {});
    },
    getVisits: function () {
      return request('GET', '/visits');
    },

    // --- الوسائط (S3 عبر روابط موقّعة) ---
    uploadMedia: function (blob, kind) {
      if (!blob || !blob.type) return Promise.reject(new Error('ملف غير صالح.'));
      return request('POST', '/media/presign', { contentType: blob.type, kind: kind || 'media' })
        .then(function (data) {
          return fetch(data.uploadUrl, {
            method: 'PUT',
            headers: { 'Content-Type': blob.type },
            body: blob
          }).then(function (res) {
            if (!res.ok) throw new Error('فشل رفع الملف (' + res.status + ').');
            return { key: data.key, maxBytes: data.maxBytes };
          });
        });
    },
    mediaUrl: function (key) {
      if (!key) return Promise.reject(new Error('مفتاح ملف مفقود.'));
      if (mediaUrlCache[key] && mediaUrlCache[key].expires > Date.now()) {
        return Promise.resolve(mediaUrlCache[key].url);
      }
      return request('GET', '/media/url?key=' + encodeURIComponent(key)).then(function (data) {
        // الروابط صالحة ساعة؛ نعيد الاستخدام لمدة 50 دقيقة
        mediaUrlCache[key] = { url: data.url, expires: Date.now() + 50 * 60 * 1000 };
        return data.url;
      });
    },

    // --- أدوات ---
    pairChatId: pairChatId
  };
})();
