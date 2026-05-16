#!/usr/bin/env python3
import json
import os
import urllib.parse
from http.server import HTTPServer, BaseHTTPRequestHandler
from datetime import datetime

DATA_DIR = 'data'
os.makedirs(DATA_DIR, exist_ok=True)

def load_data(filename, default):
    path = os.path.join(DATA_DIR, filename)
    if os.path.exists(path):
        with open(path, 'r', encoding='utf-8') as f:
            return json.load(f)
    return default

def save_data(filename, data):
    path = os.path.join(DATA_DIR, filename)
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

users = load_data('users.json', {
    'teacher1': {'password': 'teacher123', 'role': 'teacher', 'name': '张老师', 'classes': ['一班', '二班']},
    'student1': {'password': 'student123', 'role': 'student', 'name': '小明', 'class': '一班', 'parent': 'parent1'},
    'student2': {'password': 'student123', 'role': 'student', 'name': '小红', 'class': '一班', 'parent': 'parent2'},
    'student3': {'password': 'student123', 'role': 'student', 'name': '小刚', 'class': '二班', 'parent': 'parent3'},
    'parent1': {'password': 'parent123', 'role': 'parent', 'name': '小明家长', 'child': 'student1'},
    'parent2': {'password': 'parent123', 'role': 'parent', 'name': '小红家长', 'child': 'student2'},
    'parent3': {'password': 'parent123', 'role': 'parent', 'name': '小刚家长', 'child': 'student3'},
})

assignments = load_data('assignments.json', [])
submissions = load_data('submissions.json', {})
notifications = load_data('notifications.json', {})
mistakes = load_data('mistakes.json', [])

def save_all():
    save_data('users.json', users)
    save_data('assignments.json', assignments)
    save_data('submissions.json', submissions)
    save_data('notifications.json', notifications)
    save_data('mistakes.json', mistakes)

def parse_path(path):
    parts = path.strip('/').split('/')
    if len(parts) >= 4 and parts[0] == 'api' and parts[1] == 'assignments' and parts[3] == 'batch-grade':
        return 'batch-grade', parts[2]
    if len(parts) >= 5 and parts[0] == 'api' and parts[1] == 'parent' and parts[2] == 'notifications' and parts[4] == 'read':
        return 'notification-read', parts[3]
    return None, None

class Handler(BaseHTTPRequestHandler):
    def send_json(self, data, code=200):
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()
        self.wfile.write(json.dumps(data, ensure_ascii=False).encode())

    def send_html(self, content):
        self.send_response(200)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.end_headers()
        self.wfile.write(content.encode())

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()

    def get_body(self):
        content_length = int(self.headers.get('Content-Length', 0))
        return json.loads(self.rfile.read(content_length).decode())

    def do_GET(self):
        if self.path == '/':
            with open('index.html', 'r', encoding='utf-8') as f:
                self.send_html(f.read())
        elif self.path == '/style.css':
            self.send_response(200)
            self.send_header('Content-Type', 'text/css; charset=utf-8')
            self.end_headers()
            with open('style.css', 'r', encoding='utf-8') as f:
                self.wfile.write(f.read().encode())
        elif self.path == '/app.js':
            self.send_response(200)
            self.send_header('Content-Type', 'application/javascript; charset=utf-8')
            self.end_headers()
            with open('app.js', 'r', encoding='utf-8') as f:
                self.wfile.write(f.read().encode())
        elif self.path.startswith('/api/parent/notifications'):
            query = urllib.parse.urlparse(self.path).query
            params = urllib.parse.parse_qs(query)
            username = params.get('username', [None])[0]
            if not username:
                self.send_json({'success': False, 'error': '缺少用户名'})
                return
            notifs = notifications.get(username, [])
            unread_notifs = [n for n in notifs if not n['read']]
            self.send_json({'notifications': unread_notifs, 'unread_count': len(unread_notifs)})
        else:
            self.send_json({'error': 'Not found'}, 404)

    def do_POST(self):
        body = self.get_body()
        path = self.path
        
        path_type, path_id = parse_path(path)
        
        if path == '/api/login':
            username = body.get('username')
            password = body.get('password')
            if username in users and users[username]['password'] == password:
                self.send_json({'success': True, 'user': {'username': username, **users[username]}})
            else:
                self.send_json({'success': False, 'error': '用户名或密码错误'})
        
        elif path == '/api/assignments':
            if body.get('role') == 'teacher':
                self.send_json({'assignments': assignments})
            elif body.get('role') == 'student':
                student_class = users[body.get('username')]['class']
                filtered = [a for a in assignments if a['target_class'] == student_class]
                self.send_json({'assignments': filtered})
            elif body.get('role') == 'parent':
                child = users[body.get('username')]['child']
                child_class = users[child]['class']
                filtered = [a for a in assignments if a['target_class'] == child_class]
                self.send_json({'assignments': filtered})
        
        elif path == '/api/assignment/create':
            if body.get('role') != 'teacher':
                self.send_json({'success': False, 'error': '无权限'})
                return
            assignment = {
                'id': len(assignments) + 1,
                'title': body['title'],
                'description': body['description'],
                'deadline': body['deadline'],
                'subject': body['subject'],
                'attachment_url': body.get('attachment_url', ''),
                'grading_criteria': body['grading_criteria'],
                'target_class': body['target_class'],
                'created_by': body['username'],
                'created_at': datetime.now().isoformat()
            }
            assignments.append(assignment)
            save_all()
            self.send_json({'success': True, 'assignment': assignment})
        
        elif path == '/api/submit':
            assignment_id = str(body['assignment_id'])
            username = body['username']
            assignment = next((a for a in assignments if a['id'] == int(assignment_id)), None)
            
            if not assignment:
                self.send_json({'success': False, 'error': '作业不存在'})
                return
                
            now = datetime.now()
            deadline = datetime.fromisoformat(assignment['deadline'])
            
            if assignment_id not in submissions:
                submissions[assignment_id] = {}
            
            if username in submissions[assignment_id] and now > deadline:
                self.send_json({'success': False, 'error': '截止时间已过，不能修改'})
                return
            
            if username not in submissions[assignment_id] and now > deadline:
                self.send_json({'success': False, 'error': '截止时间已过，不能提交'})
                return
            
            submissions[assignment_id][username] = {
                'content': body['content'],
                'attachment_url': body.get('attachment_url', ''),
                'submitted_at': now.isoformat(),
                'graded': False
            }
            
            parent = users[username].get('parent')
            if parent:
                if parent not in notifications:
                    notifications[parent] = []
                notifications[parent].append({
                    'id': len(notifications[parent]) + 1,
                    'type': 'submitted',
                    'assignment_id': assignment['id'],
                    'assignment_title': assignment['title'],
                    'student_name': users[username]['name'],
                    'time': now.isoformat(),
                    'read': False
                })
            
            save_all()
            self.send_json({'success': True})
        
        elif path == '/api/submissions':
            assignment_id = str(body['assignment_id'])
            subs = submissions.get(assignment_id, {})
            result = []
            for username, sub in subs.items():
                result.append({
                    'username': username,
                    'student_name': users[username]['name'],
                    'class': users[username]['class'],
                    **sub
                })
            self.send_json({'submissions': result})
        
        elif path == '/api/grade':
            if body.get('role') != 'teacher':
                self.send_json({'success': False, 'error': '无权限'})
                return
            
            assignment_id = str(body['assignment_id'])
            username = body['student_username']
            
            if assignment_id not in submissions:
                submissions[assignment_id] = {}
            if username not in submissions[assignment_id]:
                submissions[assignment_id][username] = {}
            
            submissions[assignment_id][username].update({
                'score': body['score'],
                'comment': body['comment'],
                'graded': True,
                'graded_at': datetime.now().isoformat()
            })
            
            parent = users[username].get('parent')
            if parent:
                if parent not in notifications:
                    notifications[parent] = []
                assignment = next((a for a in assignments if a['id'] == int(assignment_id)), None)
                notifications[parent].append({
                    'id': len(notifications[parent]) + 1,
                    'type': 'graded',
                    'assignment_id': assignment['id'],
                    'assignment_title': assignment['title'] if assignment else '作业',
                    'student_name': users[username]['name'],
                    'score': body['score'],
                    'time': datetime.now().isoformat(),
                    'read': False
                })
            
            save_all()
            self.send_json({'success': True})
        
        elif path_type == 'batch-grade':
            if body.get('role') != 'teacher':
                self.send_json({'success': False, 'error': '无权限'})
                return
            
            assignment_id = path_id
            grades = body.get('grades', [])
            
            if not grades:
                self.send_json({'success': False, 'error': '没有提供批改数据'})
                return
            
            try:
                for grade_data in grades:
                    username = grade_data.get('student_id')
                    score = grade_data.get('score')
                    comment = grade_data.get('comment')
                    
                    if assignment_id not in submissions:
                        submissions[assignment_id] = {}
                    if username not in submissions[assignment_id]:
                        submissions[assignment_id][username] = {}
                    
                    submissions[assignment_id][username].update({
                        'score': score,
                        'comment': comment,
                        'graded': True,
                        'graded_at': datetime.now().isoformat()
                    })
                    
                    parent = users[username].get('parent')
                    if parent:
                        if parent not in notifications:
                            notifications[parent] = []
                        assignment = next((a for a in assignments if a['id'] == int(assignment_id)), None)
                        notifications[parent].append({
                            'id': len(notifications[parent]) + 1,
                            'type': 'graded',
                            'assignment_id': assignment['id'],
                            'assignment_title': assignment['title'] if assignment else '作业',
                            'student_name': users[username]['name'],
                            'score': score,
                            'time': datetime.now().isoformat(),
                            'read': False
                        })
                
                save_all()
                self.send_json({'success': True, 'updated_count': len(grades)})
            except Exception as e:
                self.send_json({'success': False, 'error': str(e)})
                return
        
        elif path == '/api/batch-grade':
            if body.get('role') != 'teacher':
                self.send_json({'success': False, 'error': '无权限'})
                return
            
            assignment_id = str(body['assignment_id'])
            student_usernames = body['student_usernames']
            score_min = body['score_min']
            score_max = body['score_max']
            template_comment = body['template_comment']
            
            for username in student_usernames:
                if assignment_id not in submissions:
                    submissions[assignment_id] = {}
                if username not in submissions[assignment_id]:
                    submissions[assignment_id][username] = {}
                
                avg_score = (score_min + score_max) // 2
                submissions[assignment_id][username].update({
                    'score': avg_score,
                    'comment': template_comment,
                    'graded': True,
                    'graded_at': datetime.now().isoformat()
                })
                
                parent = users[username].get('parent')
                if parent:
                    if parent not in notifications:
                        notifications[parent] = []
                    assignment = next((a for a in assignments if a['id'] == int(assignment_id)), None)
                    notifications[parent].append({
                        'id': len(notifications[parent]) + 1,
                        'type': 'graded',
                        'assignment_id': assignment['id'],
                        'assignment_title': assignment['title'] if assignment else '作业',
                        'student_name': users[username]['name'],
                        'score': avg_score,
                        'time': datetime.now().isoformat(),
                        'read': False
                    })
            
            save_all()
            self.send_json({'success': True})
        
        elif path == '/api/stats':
            assignment_id = str(body['assignment_id'])
            assignment = next((a for a in assignments if a['id'] == int(assignment_id)), None)
            if not assignment:
                self.send_json({'error': '作业不存在'}, 404)
                return
            
            target_class = assignment['target_class']
            class_students = [u for u in users.values() if u.get('role') == 'student' and u.get('class') == target_class]
            subs = submissions.get(assignment_id, {})
            
            graded_subs = [s for s in subs.values() if s.get('graded') and 'score' in s]
            scores = [s['score'] for s in graded_subs]
            
            avg_score = sum(scores) / len(scores) if scores else 0
            
            distribution = {'优秀(90-100)': 0, '良好(80-89)': 0, '中等(70-79)': 0, '及格(60-69)': 0, '不及格(<60)': 0}
            for s in scores:
                if s >= 90: distribution['优秀(90-100)'] += 1
                elif s >= 80: distribution['良好(80-89)'] += 1
                elif s >= 70: distribution['中等(70-79)'] += 1
                elif s >= 60: distribution['及格(60-69)'] += 1
                else: distribution['不及格(<60)'] += 1
            
            unsubmitted = [u['name'] for u in class_students if u['name'] not in [users[k]['name'] for k in subs.keys()]]
            
            self.send_json({
                'avg_score': round(avg_score, 2),
                'distribution': distribution,
                'submitted_count': len(subs),
                'total_count': len(class_students),
                'unsubmitted': unsubmitted
            })
        
        elif path == '/api/export-csv':
            assignment_id = str(body['assignment_id'])
            assignment = next((a for a in assignments if a['id'] == int(assignment_id)), None)
            if not assignment:
                self.send_json({'error': '作业不存在'}, 404)
                return
            
            target_class = assignment['target_class']
            class_students = [(k, v) for k, v in users.items() if v.get('role') == 'student' and v.get('class') == target_class]
            subs = submissions.get(assignment_id, {})
            
            csv_lines = ['学生姓名,提交状态,分数,评语']
            for username, student in class_students:
                if username in subs:
                    sub = subs[username]
                    status = '已提交'
                    score = sub.get('score', '未批改')
                    comment = sub.get('comment', '').replace(',', '，')
                else:
                    status = '未提交'
                    score = ''
                    comment = ''
                csv_lines.append(f"{student['name']},{status},{score},{comment}")
            
            self.send_json({'csv': '\n'.join(csv_lines)})
        
        elif path == '/api/notifications':
            username = body['username']
            notifs = notifications.get(username, [])
            unread_count = sum(1 for n in notifs if not n['read'])
            self.send_json({'notifications': notifs, 'unread_count': unread_count})
        
        elif path == '/api/notifications/read':
            username = body['username']
            if username in notifications:
                for n in notifications[username]:
                    n['read'] = True
            save_all()
            self.send_json({'success': True})
        
        elif path_type == 'notification-read':
            username = body.get('username')
            notification_id = int(path_id)
            if not username:
                self.send_json({'success': False, 'error': '缺少用户名'})
                return
            if username in notifications:
                for n in notifications[username]:
                    if n.get('id') == notification_id:
                        n['read'] = True
                        break
            save_all()
            self.send_json({'success': True})
        
        elif path == '/api/mistakes':
            self.send_json({'mistakes': mistakes})
        
        elif path == '/api/mistake/add':
            if body.get('role') != 'teacher':
                self.send_json({'success': False, 'error': '无权限'})
                return
            
            mistake = {
                'id': len(mistakes) + 1,
                'assignment_id': body['assignment_id'],
                'assignment_title': body['assignment_title'],
                'description': body['description'],
                'correct_answer': body['correct_answer'],
                'subject': body['subject'],
                'created_at': datetime.now().isoformat()
            }
            mistakes.append(mistake)
            save_all()
            self.send_json({'success': True, 'mistake': mistake})
        
        elif path == '/api/classes':
            if body.get('role') == 'teacher':
                self.send_json({'classes': users[body['username']]['classes']})
            else:
                self.send_json({'classes': ['一班', '二班']})
        
        else:
            self.send_json({'error': 'Not found'}, 404)

if __name__ == '__main__':
    server = HTTPServer(('localhost', 8080), Handler)
    print('服务器启动在 http://localhost:8080')
    print('测试账号:')
    print('  教师: teacher1 / teacher123')
    print('  学生: student1 / student123 (小明)')
    print('  学生: student2 / student123 (小红)')
    print('  学生: student3 / student123 (小刚)')
    print('  家长: parent1 / parent123 (小明家长)')
    server.serve_forever()
