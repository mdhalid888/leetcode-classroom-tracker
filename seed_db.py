import os
import re
import shutil
import pandas as pd
from app import app, db
from models import Student, Submission, DailySnapshot, Notification, WeeklyReport, parse_registration_number

def clean_leetcode_username(val):
    if val is None or pd.isna(val):
        return ""
    s = str(val).strip()
    if not s or s.lower() == 'nan':
        return ""
        
    # Handle full LeetCode URLs (e.g. https://leetcode.com/u/john_doe/)
    if 'leetcode.com' in s:
        s = s.rstrip('/')
        parts = s.split('/')
        if parts:
            last = parts[-1]
            if last in ['u', 'profile', 'users'] and len(parts) > 1:
                s = parts[-2]
            else:
                s = last
    s = s.lstrip('@').strip()
    return s

def parse_filename_metadata(filename):
    name_no_ext = os.path.splitext(filename)[0]
    clean_name = name_no_ext.replace('_', ' ').replace('-', ' ').strip()
    words = clean_name.split()
    
    dept = None
    year = None
    
    # Year detection (1, 2, 3, 4)
    year_match = re.search(r'\b([1-4])(?:st|nd|rd|th)?\b', clean_name, re.IGNORECASE)
    if year_match:
        year = int(year_match.group(1))
        
    # Department detection
    upper_name = clean_name.upper()
    known_depts = {
        'CSE': ['CSE', 'CS'],
        'IT': ['IT', 'INFO TECH', 'INFORMATION TECHNOLOGY'],
        'CCE': ['CCE'],
        'AI ML': ['AI ML', 'AIML', 'AI', 'ML', 'AD'],
        'CYBER': ['CYBER', 'CYS', 'CY']
    }
    
    for std_dept, aliases in known_depts.items():
        for alias in aliases:
            if re.search(r'\b' + re.escape(alias) + r'\b', upper_name):
                dept = std_dept
                break
        if dept:
            break
            
    if not dept and words:
        first_token = words[0].upper()
        if first_token.isalpha() and len(first_token) <= 6:
            dept = first_token
            
    return dept, year

def flex_find_columns(df):
    headers = [str(c).strip() for c in df.columns]
    
    name_idx = -1
    reg_idx = -1
    lc_idx = -1
    
    cleaned = []
    for h in headers:
        c_str = "".join(ch.lower() if ch.isalnum() else " " for ch in h)
        c_str = " ".join(c_str.split())
        cleaned.append(c_str)
        
    # 1. LeetCode Username column search
    for idx, c in enumerate(cleaned):
        if any(k in c for k in ['leetcode', 'lc username', 'lc id', 'lc handle', 'lc link', 'lc profile']):
            lc_idx = idx
            break
            
    if lc_idx == -1:
        for idx, c in enumerate(cleaned):
            if any(k in c for k in ['username', 'user name', 'handle', 'profile link']):
                lc_idx = idx
                break

    # 2. Register Number column search
    for idx, c in enumerate(cleaned):
        if idx == lc_idx:
            continue
        if any(k in c for k in ['register', 'reg', 'roll', 'usn', 'hallticket', 'htno', 'registration', 'enrollment']):
            reg_idx = idx
            break

    # 3. Name column search
    for idx, c in enumerate(cleaned):
        if idx == lc_idx or idx == reg_idx:
            continue
        if any(k in c for k in ['name', 'student', 'candidate', 'full name']):
            name_idx = idx
            break

    # Positional fallback for 3-column layouts
    if (name_idx == -1 or reg_idx == -1 or lc_idx == -1) and len(headers) >= 3:
        used = {name_idx, reg_idx, lc_idx} - {-1}
        unused = [i for i in range(len(headers)) if i not in used]
        
        if lc_idx == -1:
            lc_idx = len(headers) - 1
            if lc_idx in used and unused:
                lc_idx = unused.pop()
        if reg_idx == -1 and unused:
            reg_idx = unused.pop(0)
        if name_idx == -1 and unused:
            name_idx = unused.pop(0)

    return name_idx, reg_idx, lc_idx

def seed_classmates(replace=False, target_filename=None):
    modified_student_ids = []
    with app.app_context():
        if replace:
            print("Clearing all existing database records (Overwrite Mode)...")
            try:
                db.session.query(Submission).delete()
                db.session.query(DailySnapshot).delete()
                db.session.query(Notification).delete()
                db.session.query(WeeklyReport).delete()
                db.session.query(Student).delete()
                db.session.commit()
                print("Database records cleared successfully.")
            except Exception as e:
                db.session.rollback()
                print(f"Error clearing records, running schema reset: {e}")
                db.drop_all()
                db.create_all()
                print("Database schema reset successfully.")
        
        uploads_dir = os.path.join(app.root_path, 'uploads')
        if not os.path.exists(uploads_dir):
            print("Uploads folder not found.")
            return []
            
        supported_exts = ('.xlsx', '.xls', '.csv')
        if target_filename:
            target_path = os.path.join(uploads_dir, target_filename)
            roster_files = [target_filename] if os.path.exists(target_path) and target_filename.lower().endswith(supported_exts) else []
        else:
            files = os.listdir(uploads_dir)
            roster_files = [f for f in files if f.lower().endswith(supported_exts) and not f.startswith('~$') and not f.startswith('temp_')]
        
        if not roster_files:
            print("No supported Excel/CSV files found in uploads/ folder.")
            return []

        # Preload existing students once (avoids slow per-row queries against remote Postgres)
        all_existing = Student.query.all()
        existing_by_reg = {s.register_number: s for s in all_existing if s.register_number}
        existing_by_user = {s.leetcode_username: s for s in all_existing if s.leetcode_username}
            
        total_added = 0
        for f in roster_files:
            file_path = os.path.join(uploads_dir, f)
            temp_path = os.path.join(uploads_dir, f"temp_{f}")
            
            dept_from_filename, year_from_filename = parse_filename_metadata(f)
            
            print(f"Processing class file: {f} (Parsed Dept: {dept_from_filename}, Year: {year_from_filename})...")
            try:
                shutil.copy2(file_path, temp_path)
                if f.lower().endswith('.csv'):
                    df = pd.read_csv(temp_path)
                else:
                    df = pd.read_excel(temp_path)
                if os.path.exists(temp_path):
                    os.remove(temp_path)
            except Exception as e:
                print(f"Error copying/reading roster file {f}: {e}")
                if os.path.exists(temp_path):
                    try:
                        os.remove(temp_path)
                    except:
                        pass
                raise RuntimeError(f"Could not read '{f}': {e}")
                
            name_idx, reg_idx, username_idx = flex_find_columns(df)
            
            if name_idx == -1 or reg_idx == -1 or username_idx == -1:
                print(f"Warning: Skipping {f}. Could not map columns (Name: {name_idx}, Reg: {reg_idx}, Username: {username_idx}).")
                continue
                
            added_count = 0
            updated_count = 0
            touched_students = []
            seen_students = set()
            for index, row in df.iterrows():
                try:
                    name = str(row.iloc[name_idx]).strip() if name_idx < len(row) else ""
                    reg_no = str(row.iloc[reg_idx]).strip() if reg_idx < len(row) else ""
                    raw_user = row.iloc[username_idx] if username_idx < len(row) else ""
                    username = clean_leetcode_username(raw_user)
                except Exception:
                    continue
                
                if not name or not reg_no or not username or name.lower() == 'nan' or reg_no.lower() == 'nan':
                    continue
                    
                if reg_no.endswith('.0'):
                    reg_no = reg_no[:-2]
                    
                dept = dept_from_filename
                year = year_from_filename
                
                if not dept or not year:
                    parsed_dept, parsed_year = parse_registration_number(reg_no)
                    if not dept or dept == "Unknown":
                        dept = parsed_dept
                    if not year or year == 0:
                        year = parsed_year
                
                existing = existing_by_reg.get(reg_no) or existing_by_user.get(username)
                
                if existing:
                    # Keep lookup dicts consistent if reg_no or username changed
                    if existing.register_number != reg_no and reg_no in existing_by_reg and existing_by_reg[reg_no] is not existing:
                        continue
                    if existing.leetcode_username != username and username in existing_by_user and existing_by_user[username] is not existing:
                        continue

                    existing_by_reg.pop(existing.register_number, None)
                    existing_by_user.pop(existing.leetcode_username, None)

                    existing.name = name
                    existing.register_number = reg_no
                    existing.leetcode_username = username
                    if dept and dept != "Unknown":
                        existing.department = dept
                    if year and year != 0:
                        existing.academic_year = year
                    existing.is_active = True

                    existing_by_reg[reg_no] = existing
                    existing_by_user[username] = existing
                    if existing not in seen_students:
                        updated_count += 1
                        touched_students.append(existing)
                        seen_students.add(existing)
                else:
                    student = Student(
                        name=name,
                        register_number=reg_no,
                        leetcode_username=username,
                        department=dept or "IT",
                        academic_year=year or 4,
                        is_active=True
                    )
                    db.session.add(student)
                    existing_by_reg[reg_no] = student
                    existing_by_user[username] = student
                    added_count += 1
                    touched_students.append(student)
                    seen_students.add(student)
                    
            touched_regs = [st.register_number for st in touched_students if st.register_number]
            db.session.commit()
            if touched_regs:
                modified_student_ids.extend(
                    sid for (sid,) in db.session.query(Student.id).filter(Student.register_number.in_(touched_regs)).all()
                )
            print(f"Loaded from {f} -> Added: {added_count}, Updated: {updated_count} (Class: {dept or 'IT'}_{year or 4}).")
            total_added += added_count
            
        print(f"Database sync complete. Total students modified: {len(modified_student_ids)}.")
        return list(dict.fromkeys(modified_student_ids))

if __name__ == '__main__':
    seed_classmates()
