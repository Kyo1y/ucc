const POST_API_ROOT = "https://www.googleapis.com/upload/drive/v3/files";

function doPost(e) {
  const request = parseJson_(e && e.postData && e.postData.contents);
  const check = checkSignature(request);
  if (!check.ok) {
    return json_(check)
  };
  const payload = check.res;
  if (payload.action === 'createProjectFolder') {
    const { projectId, projectName } = payload;
    const response = createProjectFolder_(projectId, projectName);
    return json_(response);
  };

  if (payload.action === 'upload') {
    const { folderId, fileName, mimeType, sizeBytes } = payload;
    const response = createUploadUrl_(folderId, fileName, mimeType, sizeBytes);
    return json_(response);
  };

  if (payload.action === 'trash') {
    const response = trashFile_(payload.fileId);
    return json_(response);
  };

  if (payload.action === 'share') {
    const { fileId, scope, emails } = payload;
    const response = shareFile_(fileId, scope, emails);
    return json_(response);
  }

  if (payload.action === 'updatePermissions') {
    const { fileId, scope, emailPermissionPairs } = payload;
    const response = updateUserPermissions_(fileId, scope, emailPermissionPairs);
    return json_(response);
  }

  if (payload.action === 'removePermissions') {
    const { fileId, emailPermissionPairs } = payload;
    const response = removeUserPermissions_(fileId, emailPermissionPairs);
    return json_(response);
  }

  return json_({ ok: false, res: 'Unknown action' });

}

function createProjectFolder_(projectId, projectName) {
  const rootFolderId = PropertiesService.getScriptProperties()
    .getProperty('ROOT_FOLDER_ID');

  if (!rootFolderId) {
    return { ok: false, res: 'GAS Missing ROOT_FOLDER_ID' };
  }

  const response = UrlFetchApp.fetch(
    'https://www.googleapis.com/drive/v3/files?supportsAllDrives=true&fields=id',
    {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: `Bearer ${ScriptApp.getOAuthToken()}` },
      payload: JSON.stringify({
        name: `${projectName} (${projectId})`,
        mimeType: 'application/vnd.google-apps.folder',
        parents: [rootFolderId],
      }),
      muteHttpExceptions: true,
    }
  );

  const status = response.getResponseCode();
  if (status < 200 || status >= 300) {
    return { ok: false, res: readDriveError_(response, status) };
  }

  const data = parseJson_(response.getContentText());
  if (typeof data?.id !== 'string' || !data.id.trim()) {
    return { ok: false, res: 'Drive did not return a folder ID' };
  }

  return { ok: true, res: data.id };
}

function createUploadUrl_(folderId, fileName, mimeType, sizeBytes) {
  if (!Number.isSafeInteger(sizeBytes) || sizeBytes < 0) {
    return { ok: false, res: 'sizeBytes must be a nonnegative integer' };
  }

  const contentType = mimeType || 'application/octet-stream';
  const endpoint = `${POST_API_ROOT}?uploadType=resumable&supportsAllDrives=true&fields=id,webViewLink`;

  const response = UrlFetchApp.fetch(endpoint, {
    method: 'post',
    contentType: 'application/json; charset=UTF-8',
    headers: {
      Authorization: `Bearer ${ScriptApp.getOAuthToken()}`,
      'X-Upload-Content-Type': contentType,
      'X-Upload-Content-Length': String(sizeBytes),
    },
    payload: JSON.stringify({
      name: fileName,
      mimeType: contentType,
      parents: [folderId],
    }),
    muteHttpExceptions: true,
  });

  const status = response.getResponseCode();
  if (status < 200 || status >= 300) {
    return { ok: false, res: readDriveError_(response, status) };
  }

  const headers = response.getAllHeaders();
  const locationHeader = Object.keys(headers)
    .find(name => name.toLowerCase() === 'location');
  const uploadUrl = locationHeader ? headers[locationHeader] : null;

  if (typeof uploadUrl !== 'string' || !uploadUrl.trim()) {
    return { ok: false, res: 'Drive did not return an upload URL' };
  }

  return { ok: true, res: uploadUrl };
}

function trashFile_(fileId) {
  const response = UrlFetchApp.fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?supportsAllDrives=true`,
    {
      method: 'patch',
      contentType: 'application/json',
      headers: {
        Authorization: `Bearer ${ScriptApp.getOAuthToken()}`,
      },
      payload: JSON.stringify({ trashed: true }),
      muteHttpExceptions: true,
    }
  );
  const status = response.getResponseCode();
  if (status >= 300) {
    return { ok: false, res: `Trashing File Failed: ${status}` };
  };
  return { ok: true, res: 'success' };
}
// integrate later
function recoverFile_(fileId) {
  const response = UrlFetchApp.fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?supportsAllDrives=true`,
    {
      method: 'patch',
      contentType: 'application/json',
      headers: {
        Authorization: `Bearer ${ScriptApp.getOAuthToken()}`,
      },
      payload: JSON.stringify({ trashed: false }),
      muteHttpExceptions: true,
    }
  );
  if (response.getResponseCode() !== 200) {
    return { ok: false, res: `Recovering File Failed: ${response.getResponseCode()}` };
  };
  return { ok: true, res: 'success' };
}
// everyone in `emails` will get `scope`
function shareFile_(fileId, scope, emails) {
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions` +
    '?supportsAllDrives=true&sendNotificationEmail=false&fields=id';
  const accessToken = ScriptApp.getOAuthToken();
  const results = [];

  for (const email of new Set(emails)) {
    results.push(writeDrivePermission_(url, 'post', accessToken, email, {
      type: 'user',
      role: scope,
      emailAddress: email,
    }));
  }

  return { ok: true, res: results };
}

function updateUserPermissions_(fileId, scope, emailPermissionPairs) {
  const baseUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions`;
  const accessToken = ScriptApp.getOAuthToken();
  const results = [];

  for (const { email, permissionId } of Object.values(emailPermissionPairs)) {
    const url = `${baseUrl}/${encodeURIComponent(permissionId)}?supportsAllDrives=true&fields=id`;
    results.push(writeDrivePermission_(url, 'patch', accessToken, email, {
      role: scope,
    }));
  }

  return { ok: true, res: results };
}

function writeDrivePermission_(url, method, accessToken, email, permission) {
  const response = UrlFetchApp.fetch(url, {
    method,
    contentType: 'application/json',
    headers: { Authorization: `Bearer ${accessToken}` },
    payload: JSON.stringify(permission),
    muteHttpExceptions: true,
  });

  const status = response.getResponseCode();
  if (status < 200 || status >= 300) {
    return { ok: false, res: { email, ...readDriveError_(response, status) } };
  }

  const data = parseJson_(response.getContentText());
  if (typeof data?.id !== 'string' || !data.id.trim()) {
    return {
      ok: false,
      res: { email, status, message: 'Drive did not return a permission ID' },
    };
  }

  return { ok: true, res: { email, permissionId: data.id } };
}

function readDriveError_(response, status) {
  const data = parseJson_(response.getContentText());

  return {
    status,
    message: data?.error?.message || `Drive returned HTTP ${status}`,
    reason: data?.error?.errors?.[0]?.reason,
  };
}
function removeUserPermissions_(fileId, emailPermissionPairs) {
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions`;
  const accessToken = ScriptApp.getOAuthToken();
  const results = [];

  for (const { email, permissionId } of Object.values(emailPermissionPairs)) {
    const response = UrlFetchApp.fetch(
      `${url}/${encodeURIComponent(permissionId)}?supportsAllDrives=true`,
      {
        method: 'delete',
        headers: { Authorization: `Bearer ${accessToken}` },
        muteHttpExceptions: true,
      }
    );

    const status = response.getResponseCode();
    const success = status >= 200 && status < 300;
    let res;

    if (!success) {
      const data = parseJson_(response.getContentText());
      res = {
        email,
        permissionId,
        status,
        message: data?.error?.message || `Drive returned HTTP ${status}`,
        reason: data?.error?.errors?.[0]?.reason,
      };
    } else {
      res = { email, permissionId };
    }

    results.push({ ok: success, res });
  }
  return { ok: true, res: results };
}

function checkSignature(request) {
  if (!request || typeof request.payload !== 'string' ||
      typeof request.signature !== 'string' ||
      request.signature.length !== 64 ||
      !/^[0-9a-f]{64}$/.test(request.signature)) 
  {
    return { ok: false, res: 'Unauthorized' };
  };

  const secret = PropertiesService.getScriptProperties().getProperty("UCC_WEBHOOK_SECRET");
  if (!secret) {
    return { ok: false, res: 'GAS is Missing Secret' };
  }

  const expected = Utilities.computeHmacSha256Signature(
    request.payload, secret, Utilities.Charset.UTF_8
  );

  let difference = 0;
  for (let i = 0; i < expected.length; i++) {
    const receivedByte = parseInt(request.signature.slice(i * 2, i * 2 + 2), 16);
    difference |= (expected[i] & 0xff) ^ receivedByte;
  };
  if (difference !== 0) {
    return { ok: false, res: 'Unauthorized' };
  };

  const payload = parseJson_(request.payload);
  const maxClockDifferenceMs = 60000;
  if (!payload || !Number.isSafeInteger(payload.issuedAt) ||
      Math.abs(Date.now() - payload.issuedAt) > maxClockDifferenceMs) {
    return { ok: false, res: 'Unauthorized' };
  };
  
  return { ok: true, res: payload };
}

function json_(body) {
  return ContentService.createTextOutput(JSON.stringify(body))
    .setMimeType(ContentService.MimeType.JSON);
}

function parseJson_(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

// Run once from the editor to approve the permissions prompt.
function authorize() {
  DriveApp.getRootFolder();
  UrlFetchApp.fetch('https://www.google.com');
}





