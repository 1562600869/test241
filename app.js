let currentUser = null;
let currentAssignmentId = null;
let submissionsCache = [];

async function api(url, data) {
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    });
    return await response.json();
}

document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    
    const result = await api('/api/login', { username, password });
    
    if (result.success) {
        currentUser = result.user;
        showMainPage();
    } else {
        document.getElementById('login-error').textContent = result.error || '登录失败';
    }
});

function showMainPage() {
    document.getElementById('login-page').classList.remove('active');
    document.getElementById('main-page').classList.add('active');
    
    const roleNames = { 'teacher': '教师', 'student': '学生', 'parent': '家长' };
    document.getElementById('user-display').textContent = `${currentUser.name} (${roleNames[currentUser.role]})`;
    
    if (currentUser.role === 'teacher') {
        document.getElementById('create-assignment-btn').style.display = 'block';
        document.getElementById('nav-grading').style.display = 'block';
        document.getElementById('nav-stats').style.display = 'block';
        document.getElementById('add-mistake-btn').style.display = 'block';
        document.querySelector('[data-page="submit"]').style.display = 'none';
    } else if (currentUser.role === 'student') {
        document.getElementById('nav-grading').style.display = 'none';
        document.getElementById('nav-stats').style.display = 'none';
    } else if (currentUser.role === 'parent') {
        document.getElementById('nav-grading').style.display = 'none';
        document.getElementById('nav-stats').style.display = 'none';
        document.querySelector('[data-page="submit"]').style.display = 'none';
    }
    
    loadAssignments();
    loadClasses();
    loadNotifications();
    loadMistakes();
}

document.getElementById('logout-btn').addEventListener('click', () => {
    currentUser = null;
    document.getElementById('main-page').classList.remove('active');
    document.getElementById('login-page').classList.add('active');
});

document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', () => {
        const page = item.dataset.page;
        document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
        document.querySelectorAll('.content-page').forEach(p => p.classList.remove('active'));
        item.classList.add('active');
        document.getElementById(`page-${page}`).classList.add('active');
        
        if (page === 'assignments') loadAssignments();
        if (page === 'submit') loadSubmitAssignments();
        if (page === 'grading') loadGradingAssignments();
        if (page === 'stats') loadStatsAssignments();
        if (page === 'notifications') loadNotifications();
        if (page === 'mistakes') loadMistakes();
    });
});

async function loadAssignments() {
    const result = await api('/api/assignments', { 
        role: currentUser.role, 
        username: currentUser.username 
    });
    
    const list = document.getElementById('assignments-list');
    list.innerHTML = '';
    
    result.assignments.forEach(assignment => {
        const card = document.createElement('div');
        card.className = 'card';
        card.innerHTML = `
            <h3>${assignment.title}</h3>
            <div class="meta">
                <span>科目: ${assignment.subject}</span>
                <span>班级: ${assignment.target_class}</span>
                <span>截止: ${new Date(assignment.deadline).toLocaleString()}</span>
            </div>
            <div class="description">${assignment.description}</div>
            ${assignment.attachment_url ? `<p><a href="${assignment.attachment_url}" target="_blank">查看附件</a></p>` : ''}
            <p><strong>评分标准:</strong> ${assignment.grading_criteria}</p>
        `;
        list.appendChild(card);
    });
}

async function loadClasses() {
    const result = await api('/api/classes', { 
        role: currentUser.role, 
        username: currentUser.username 
    });
    
    const select = document.getElementById('assignment-class');
    select.innerHTML = '';
    result.classes.forEach(cls => {
        const option = document.createElement('option');
        option.value = cls;
        option.textContent = cls;
        select.appendChild(option);
    });
}

async function loadSubmitAssignments() {
    const result = await api('/api/assignments', { 
        role: currentUser.role, 
        username: currentUser.username 
    });
    
    const select = document.getElementById('submit-assignment-id');
    select.innerHTML = '';
    result.assignments.forEach(assignment => {
        const option = document.createElement('option');
        option.value = assignment.id;
        option.textContent = assignment.title;
        select.appendChild(option);
    });
}

document.getElementById('submit-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const assignmentId = document.getElementById('submit-assignment-id').value;
    const content = document.getElementById('submit-content').value;
    const attachment = document.getElementById('submit-attachment').value;
    
    const result = await api('/api/submit', {
        assignment_id: parseInt(assignmentId),
        username: currentUser.username,
        content,
        attachment_url: attachment
    });
    
    if (result.success) {
        alert('提交成功！');
        document.getElementById('submit-form').reset();
    } else {
        alert(result.error || '提交失败');
    }
});

document.getElementById('create-assignment-btn').addEventListener('click', () => {
    document.getElementById('create-assignment-modal').classList.add('active');
});

document.getElementById('create-assignment-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const result = await api('/api/assignment/create', {
        role: currentUser.role,
        username: currentUser.username,
        title: document.getElementById('assignment-title').value,
        description: document.getElementById('assignment-description').value,
        subject: document.getElementById('assignment-subject').value,
        deadline: document.getElementById('assignment-deadline').value,
        target_class: document.getElementById('assignment-class').value,
        attachment_url: document.getElementById('assignment-attachment').value,
        grading_criteria: document.getElementById('assignment-criteria').value
    });
    
    if (result.success) {
        alert('作业发布成功！');
        document.getElementById('create-assignment-modal').classList.remove('active');
        document.getElementById('create-assignment-form').reset();
        loadAssignments();
        loadGradingAssignments();
        loadStatsAssignments();
        loadMistakeAssignments();
    } else {
        alert(result.error || '发布失败');
    }
});

async function loadGradingAssignments() {
    const result = await api('/api/assignments', { 
        role: currentUser.role, 
        username: currentUser.username 
    });
    
    const select = document.getElementById('grading-assignment-select');
    select.innerHTML = '<option value="">选择作业</option>';
    result.assignments.forEach(assignment => {
        const option = document.createElement('option');
        option.value = assignment.id;
        option.textContent = assignment.title;
        select.appendChild(option);
    });
}

document.getElementById('grading-assignment-select').addEventListener('change', async (e) => {
    const assignmentId = e.target.value;
    if (!assignmentId) {
        document.getElementById('submissions-list').innerHTML = '';
        return;
    }
    
    currentAssignmentId = assignmentId;
    const result = await api('/api/submissions', { assignment_id: parseInt(assignmentId) });
    submissionsCache = result.submissions;
    
    const list = document.getElementById('submissions-list');
    list.innerHTML = '';
    
    result.submissions.forEach(sub => {
        const card = document.createElement('div');
        card.className = 'card';
        card.innerHTML = `
            <h3>${sub.student_name}</h3>
            <div class="meta">
                <span>班级: ${sub.class}</span>
                <span>提交时间: ${new Date(sub.submitted_at).toLocaleString()}</span>
            </div>
            <div class="submission-content">
                <p>${sub.content}</p>
                ${sub.attachment_url ? `<p><a href="${sub.attachment_url}" target="_blank">附件</a></p>` : ''}
            </div>
            ${sub.graded ? `
                <div class="graded-info">
                    <div class="score">${sub.score} 分</div>
                    <div class="comment">${sub.comment}</div>
                </div>
            ` : `
                <button class="btn btn-primary grade-btn" data-username="${sub.username}" style="width: auto;">批改</button>
            `}
        `;
        list.appendChild(card);
    });
    
    document.querySelectorAll('.grade-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const username = btn.dataset.username;
            const sub = submissionsCache.find(s => s.username === username);
            document.getElementById('grade-student-username').value = username;
            document.getElementById('grade-submission-info').innerHTML = `
                <div style="padding: 0 25px 15px;">
                    <h4>${sub.student_name} 的作业</h4>
                    <div class="submission-content">
                        <p>${sub.content}</p>
                        ${sub.attachment_url ? `<p><a href="${sub.attachment_url}" target="_blank">附件</a></p>` : ''}
                    </div>
                </div>
            `;
            document.getElementById('grade-modal').classList.add('active');
        });
    });
});

document.getElementById('grade-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const result = await api('/api/grade', {
        role: currentUser.role,
        username: currentUser.username,
        assignment_id: parseInt(currentAssignmentId),
        student_username: document.getElementById('grade-student-username').value,
        score: parseInt(document.getElementById('grade-score').value),
        comment: document.getElementById('grade-comment').value
    });
    
    if (result.success) {
        alert('批改成功！');
        document.getElementById('grade-modal').classList.remove('active');
        document.getElementById('grade-form').reset();
        document.getElementById('grading-assignment-select').dispatchEvent(new Event('change'));
    } else {
        alert(result.error || '批改失败');
    }
});

document.getElementById('batch-grade-btn').addEventListener('click', () => {
    if (!currentAssignmentId) {
        alert('请先选择作业');
        return;
    }
    
    const list = document.getElementById('batch-students-list');
    list.innerHTML = '';
    
    submissionsCache.forEach(sub => {
        if (!sub.graded) {
            const item = document.createElement('div');
            item.className = 'checkbox-item';
            item.innerHTML = `
                <input type="checkbox" value="${sub.username}" id="batch-${sub.username}">
                <label for="batch-${sub.username}">${sub.student_name}</label>
            `;
            list.appendChild(item);
        }
    });
    
    if (list.children.length === 0) {
        alert('没有待批改的学生');
        return;
    }
    
    document.getElementById('batch-grade-modal').classList.add('active');
});

document.getElementById('batch-grade-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const checkboxes = document.querySelectorAll('#batch-students-list input:checked');
    const studentUsernames = Array.from(checkboxes).map(cb => cb.value);
    
    if (studentUsernames.length === 0) {
        alert('请至少选择一名学生');
        return;
    }
    
    const scoreMin = parseInt(document.getElementById('batch-score-min').value);
    const scoreMax = parseInt(document.getElementById('batch-score-max').value);
    const comment = document.getElementById('batch-comment').value;
    const avgScore = Math.floor((scoreMin + scoreMax) / 2);
    
    const grades = studentUsernames.map(username => ({
        student_id: username,
        score: avgScore,
        comment: comment
    }));
    
    const result = await api(`/api/assignments/${currentAssignmentId}/batch-grade`, {
        role: currentUser.role,
        username: currentUser.username,
        grades: grades
    });
    
    if (result.success) {
        alert(`批量批改成功！共批改 ${result.updated_count} 名学生`);
        document.getElementById('batch-grade-modal').classList.remove('active');
        document.getElementById('batch-grade-form').reset();
        document.getElementById('grading-assignment-select').dispatchEvent(new Event('change'));
    } else {
        alert(result.error || '批改失败');
    }
});

async function loadStatsAssignments() {
    const result = await api('/api/assignments', { 
        role: currentUser.role, 
        username: currentUser.username 
    });
    
    const select = document.getElementById('stats-assignment-select');
    select.innerHTML = '<option value="">选择作业</option>';
    result.assignments.forEach(assignment => {
        const option = document.createElement('option');
        option.value = assignment.id;
        option.textContent = assignment.title;
        select.appendChild(option);
    });
}

document.getElementById('stats-assignment-select').addEventListener('change', async (e) => {
    const assignmentId = e.target.value;
    if (!assignmentId) {
        document.getElementById('stats-content').innerHTML = '';
        return;
    }
    
    const result = await api('/api/stats', { assignment_id: parseInt(assignmentId) });
    
    const maxCount = Math.max(...Object.values(result.distribution), 1);
    
    let html = `
        <div class="stats-grid">
            <div class="stat-card">
                <div class="number">${result.avg_score}</div>
                <div class="label">平均分</div>
            </div>
            <div class="stat-card">
                <div class="number">${result.submitted_count}/${result.total_count}</div>
                <div class="label">提交人数</div>
            </div>
        </div>
        
        <div class="distribution">
            <h4>分数分布</h4>
    `;
    
    for (const [label, count] of Object.entries(result.distribution)) {
        const width = (count / maxCount) * 100;
        html += `
            <div class="dist-bar">
                <span class="label">${label}</span>
                <div class="bar"><div class="fill" style="width: ${width}%"></div></div>
                <span class="count">${count}</span>
            </div>
        `;
    }
    
    html += '</div>';
    
    if (result.unsubmitted.length > 0) {
        html += `
            <div class="unsubmitted-list">
                <h4>未提交名单 (${result.unsubmitted.length}人)</h4>
                <ul>
                    ${result.unsubmitted.map(name => `<li>${name}</li>`).join('')}
                </ul>
            </div>
        `;
    }
    
    document.getElementById('stats-content').innerHTML = html;
});

document.getElementById('export-csv-btn').addEventListener('click', async () => {
    const select = document.getElementById('stats-assignment-select');
    const assignmentId = select.value;
    if (!assignmentId) {
        alert('请先选择作业');
        return;
    }
    
    const result = await api('/api/export-csv', { assignment_id: parseInt(assignmentId) });
    
    const blob = new Blob([result.csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `成绩_${select.options[select.selectedIndex].text}.csv`;
    link.click();
});

async function loadNotifications() {
    let result;
    if (currentUser.role === 'parent') {
        const response = await fetch(`/api/parent/notifications?username=${encodeURIComponent(currentUser.username)}`);
        result = await response.json();
    } else {
        result = await api('/api/notifications', { username: currentUser.username });
    }
    
    const list = document.getElementById('notifications-list');
    list.innerHTML = '';
    
    const badge = document.querySelector('#nav-notifications .badge');
    if (result.unread_count > 0) {
        if (!badge) {
            const b = document.createElement('span');
            b.className = 'badge';
            b.textContent = result.unread_count;
            document.getElementById('nav-notifications').appendChild(b);
        } else {
            badge.textContent = result.unread_count;
        }
    } else if (badge) {
        badge.remove();
    }
    
    result.notifications.forEach(notif => {
        const card = document.createElement('div');
        card.className = `card notification-item ${notif.read ? '' : 'unread'}`;
        card.innerHTML = `
            <div class="notification-icon ${notif.type}">
                ${notif.type === 'submitted' ? '提' : '批'}
            </div>
            <div class="notification-content">
                <div class="type">
                    ${notif.type === 'submitted' ? '作业已提交' : '作业已批改'}
                </div>
                <div class="message">
                    ${notif.student_name} - ${notif.assignment_title}
                    ${notif.type === 'graded' ? `<br>分数: ${notif.score} 分` : ''}
                </div>
                <div class="time">${new Date(notif.time).toLocaleString()}</div>
            </div>
            ${!notif.read ? `<button class="btn btn-secondary mark-one-read" data-id="${notif.id}" style="margin-left: auto; align-self: center; padding: 5px 10px; font-size: 12px;">标记已读</button>` : ''}
        `;
        list.appendChild(card);
    });
    
    document.querySelectorAll('.mark-one-read').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const notificationId = e.target.dataset.id;
            if (currentUser.role === 'parent') {
                await api(`/api/parent/notifications/${notificationId}/read`, { username: currentUser.username });
            } else {
                await api('/api/notifications/read', { username: currentUser.username });
            }
            loadNotifications();
        });
    });
}

document.getElementById('mark-read-btn').addEventListener('click', async () => {
    await api('/api/notifications/read', { username: currentUser.username });
    loadNotifications();
});

async function loadMistakes() {
    const result = await api('/api/mistakes', {});
    
    const list = document.getElementById('mistakes-list');
    list.innerHTML = '';
    
    result.mistakes.forEach(mistake => {
        const card = document.createElement('div');
        card.className = 'card mistake-card';
        card.innerHTML = `
            <span class="subject">${mistake.subject}</span>
            <h3>${mistake.assignment_title}</h3>
            <div class="description">${mistake.description}</div>
            <div class="answer">
                <h5>正确答案/解析</h5>
                <p>${mistake.correct_answer}</p>
            </div>
        `;
        list.appendChild(card);
    });
}

document.getElementById('add-mistake-btn').addEventListener('click', async () => {
    await loadMistakeAssignments();
    document.getElementById('mistake-modal').classList.add('active');
});

async function loadMistakeAssignments() {
    const result = await api('/api/assignments', { 
        role: currentUser.role, 
        username: currentUser.username 
    });
    
    const select = document.getElementById('mistake-assignment');
    select.innerHTML = '';
    result.assignments.forEach(assignment => {
        const option = document.createElement('option');
        option.value = assignment.id;
        option.textContent = assignment.title;
        select.appendChild(option);
    });
}

document.getElementById('mistake-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const select = document.getElementById('mistake-assignment');
    
    const result = await api('/api/mistake/add', {
        role: currentUser.role,
        username: currentUser.username,
        assignment_id: parseInt(select.value),
        assignment_title: select.options[select.selectedIndex].text,
        description: document.getElementById('mistake-description').value,
        correct_answer: document.getElementById('mistake-answer').value,
        subject: document.getElementById('mistake-subject').value
    });
    
    if (result.success) {
        alert('错题添加成功！');
        document.getElementById('mistake-modal').classList.remove('active');
        document.getElementById('mistake-form').reset();
        loadMistakes();
    } else {
        alert(result.error || '添加失败');
    }
});

document.querySelectorAll('.modal .close').forEach(close => {
    close.addEventListener('click', () => {
        close.closest('.modal').classList.remove('active');
    });
});

document.querySelectorAll('.modal').forEach(modal => {
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.classList.remove('active');
        }
    });
});
