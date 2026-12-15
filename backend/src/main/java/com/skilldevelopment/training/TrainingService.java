package com.skilldevelopment.training;

import com.skilldevelopment.people.PersonSearch;
import com.skilldevelopment.notification.NotificationOutbox;
import static com.skilldevelopment.notification.NotificationOutbox.Kind.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.web.server.ResponseStatusException;

@Service
public class TrainingService {
    private final JdbcClient db;
    private static final ZoneId BUSINESS_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final String FROM = " FROM training_enrollments t JOIN user_accounts e ON e.id=t.employee_id ";
    private static final String SCOPE = """
        WHERE (:role='HR' OR :role='ADMIN' OR (:role='EMPLOYEE' AND t.employee_id=:actor)
           OR (:role='MANAGER' AND EXISTS (SELECT 1 FROM manager_employee_scope m
                         WHERE m.employee_id=t.employee_id AND m.manager_id=:actor)))
        """;
    private static final String FILTER = " AND (:status IS NULL OR t.status=:status) AND (" + PersonSearch.PREDICATE
            + " OR LOCATE(:q,t.course_title)>0 OR LOCATE(:q,t.skill_name)>0) ";
    private static final String SELECT = "SELECT t.*,e.full_name AS employee_name,e.active AS employee_active ";
    private static final String NONTERMINAL = "t.status IN ('ASSIGNED','IN_PROGRESS','PENDING_COMPLETION')";

    private final NotificationOutbox notifications;
    public TrainingService(JdbcClient db, NotificationOutbox notifications) {
        this.db = db;
        this.notifications = notifications;
    }

    private void trainingEvent(NotificationOutbox.Kind kind, long employee, long id, long version) {
        notifications.workflow(kind, id + "-" + version, employee, id, null);
    }

    public record Enrollment(long id, long employeeId, String employeeName, boolean employeeActive,
            long courseId, String courseTitle, long skillId, String skillName, int targetLevel, String resourceUrl,
            LocalDate dueOn, String status, int progress, long version, LocalDateTime assignedAt,
            LocalDateTime updatedAt, LocalDateTime completedAt, boolean overdue) { }
    public record Recognition(long enrollmentId, long employeeId, String courseTitle, String skillName,
            int targetLevel, int currentLevel, LocalDateTime completedAt, String managerName,
            Long requestId, String recognitionStatus) { }
    public record RecognitionPage(List<Recognition> items, long total, int page, int size) { }
    private static final String RECOGNITION_SELECT = """
        SELECT t.id AS enrollment_id,t.employee_id,t.course_title,t.skill_name,t.target_level,
               COALESCE(es.level,0) AS current_level,t.completed_at,
               (SELECT a.full_name FROM training_history h JOIN user_accounts a ON a.id=h.actor_id
                 WHERE h.enrollment_id=t.id AND h.action='CONFIRM' ORDER BY h.id DESC LIMIT 1) AS manager_name,
               r.id AS request_id,
               CASE WHEN r.id IS NOT NULL THEN r.status
                    WHEN NOT e.active OR e.role<>'EMPLOYEE' OR NOT s.active THEN 'INELIGIBLE'
                    WHEN (SELECT COUNT(*) FROM training_learning_tasks k WHERE k.enrollment_id=t.id AND k.status='ACCEPTED')<2
                      OR EXISTS (SELECT 1 FROM training_learning_tasks k WHERE k.enrollment_id=t.id AND k.status<>'ACCEPTED')
                      THEN 'LEGACY'
                    WHEN COALESCE(es.level,0)>=t.target_level THEN 'NOT_NEEDED'
                    WHEN EXISTS (SELECT 1 FROM skill_update_requests x WHERE x.employee_id=t.employee_id AND x.skill_id=t.skill_id
                      AND x.status IN ('PENDING_MANAGER','APPROVED_MANAGER','EVIDENCE_MANAGER','EVIDENCE_HR')) THEN 'BLOCKED'
                    ELSE 'READY' END AS recognition_status
        FROM training_enrollments t JOIN user_accounts e ON e.id=t.employee_id JOIN skills s ON s.id=t.skill_id
        LEFT JOIN employee_skills es ON es.employee_id=t.employee_id AND es.skill_id=t.skill_id
        LEFT JOIN skill_update_requests r ON r.training_enrollment_id=t.id
        WHERE t.status='COMPLETED'
        """;
    private Recognition recognitionRow(long id) {
        return db.sql(RECOGNITION_SELECT+" AND t.id=:id").param("id",id).query(Recognition.class)
            .optional().orElseThrow(TrainingService::missing);
    }
    @Transactional(readOnly=true)
    public Recognition recognition(String username,String role,long id) {
        visibleEnrollment(activeActor(username,role),id);
        return recognitionRow(id);
    }
    @Transactional(readOnly=true,isolation=Isolation.REPEATABLE_READ)
    public RecognitionPage recognitionHistory(String username,String role,Long employeeId,int page,int size) {
        var actor=activeActor(username,role);
        rejectAdmin(actor);
        long employee=employeeId==null?actor.id():employeeId;
        if (role.equals("EMPLOYEE") && employee!=actor.id()) throw missing();
        if (!db.sql("""
            SELECT EXISTS (SELECT 1 FROM user_accounts e WHERE e.id=:employee AND e.role='EMPLOYEE'
             AND (:role='HR' OR (:role='EMPLOYEE' AND e.id=:actor) OR (:role='MANAGER' AND EXISTS
                (SELECT 1 FROM manager_employee_scope m WHERE m.employee_id=e.id AND m.manager_id=:actor))))
            """).param("employee",employee).param("role",role).param("actor",actor.id()).query(Boolean.class).single()) throw missing();
        long total=db.sql("SELECT COUNT(*) FROM training_enrollments WHERE employee_id=:employee AND status='COMPLETED'")
            .param("employee",employee).query(Long.class).single();
        var rows=db.sql(RECOGNITION_SELECT+" AND t.employee_id=:employee ORDER BY t.completed_at DESC,t.id DESC LIMIT :size OFFSET :offset")
            .param("employee",employee).param("size",size).param("offset",(long)page*size).query(Recognition.class).list();
        return new RecognitionPage(rows,total,page,size);
    }
    @Transactional(isolation=Isolation.READ_COMMITTED)
    public Recognition proposeRecognition(String username,long id,long version) {
        var actor=activeActor(username,"MANAGER");
        var old=lockEnrollment(actor,id,version,false);
        if (!old.status().equals("COMPLETED")) throw conflict("Chỉ đề xuất kỹ năng từ lượt học đã hoàn thành.");
        createRecognition(id,actor.id());
        return recognitionRow(id);
    }
    // Caller holds the employee and Manager account locks, then enrollment lock.
    // Same employee lock serializes regular self-submission and HR skill confirmation.
    private void createRecognition(long id,long manager) {
        var row=recognitionRow(id);
        if (!row.recognitionStatus().equals("READY")) return;
        var enrollment=byId(id);
        String experience="Đề xuất từ đào tạo #"+id+": "+row.courseTitle()+". Manager đã đánh giá lộ trình; cấp mục tiêu là đề xuất, chờ HR công nhận.";
        String evidence=db.sql("SELECT evidence_url FROM training_learning_tasks WHERE enrollment_id=:id AND status='ACCEPTED' AND evidence_url IS NOT NULL ORDER BY sequence_no LIMIT 1")
            .param("id",id).query(String.class).optional().orElse(null);
        db.sql("""
            INSERT INTO skill_update_requests(employee_id,skill_id,self_level,experience,evidence_url,status,submitted_at,training_enrollment_id)
            VALUES (:employee,:skill,:level,:experience,:evidence,'APPROVED_MANAGER',UTC_TIMESTAMP(6),:id)
            """).param("employee",row.employeeId()).param("skill",enrollment.skillId()).param("level",row.targetLevel())
            .param("experience",experience).param("evidence",evidence).param("id",id).update();
        long request=db.sql("SELECT id FROM skill_update_requests WHERE training_enrollment_id=:id").param("id",id).query(Long.class).single();
        db.sql("""
            INSERT INTO skill_request_reviews(request_id,reviewer_id,stage,decision,evaluated_level,review_comment,reviewed_at)
            VALUES (:request,:manager,'MANAGER','APPROVED',:level,:comment,UTC_TIMESTAMP(6))
            """).param("request",request).param("manager",manager).param("level",row.targetLevel())
            .param("comment","Manager đề xuất công nhận cấp mục tiêu sau khi xác nhận kết quả đào tạo #"+id).update();
        notifications.enqueue(MANAGER_APPROVED,"training-"+request,row.employeeId(),request);
    }

    public record Page(List<Enrollment> items, long total, int page, int size) { }
    public record Summary(long total, long assigned, long inProgress, long pendingCompletion, long completed,
                          long cancelled, long overdue) { }
    public record History(long id, String actorName, String action, String previousStatus, String newStatus,
                          Integer previousProgress, int newProgress, String reason, LocalDateTime occurredAt) { }
    public record EmployeeOption(long id, String name, String username) { }
    public record CourseOption(long id, String title, String skillName, int targetLevel) { }
    private record Account(long id, String username, String role, boolean active) { }
    private record Course(long id, long skillId, String title, int targetLevel, String url, boolean active) { }
    public record Task(long id, int sequenceNo, String title, String objective, String status, String resultText,
                       String evidenceUrl, String reviewReason, LocalDateTime updatedAt) { }
    public record TaskPage(List<Task> items, long version, String enrollmentStatus) { }
    public record TaskEvent(long id, String actorName, String previousStatus, String newStatus, String resultText,
                            String evidenceUrl, String reason, LocalDateTime occurredAt) { }
    private record TaskCount(long total, long accepted) { }
    private record Locked(long id, long employeeId, String status, int progress, long version) { }

    @Transactional(readOnly=true)
    public Summary summary(String username, String role) {
        var actor = activeActor(username, role);
        return scoped("""
            SELECT COUNT(*) AS total, COALESCE(SUM(t.status='ASSIGNED'),0) AS assigned,
                   COALESCE(SUM(t.status='IN_PROGRESS'),0) AS in_progress,
                   COALESCE(SUM(t.status='PENDING_COMPLETION'),0) AS pending_completion,
                   COALESCE(SUM(t.status='COMPLETED'),0) AS completed,
                   COALESCE(SUM(t.status='CANCELLED'),0) AS cancelled,
                   COALESCE(SUM(t.due_on<:today AND
            """ + NONTERMINAL + "),0) AS overdue " + FROM + SCOPE, actor)
            .param("today", today()).query((r,i) -> new Summary(r.getLong("total"),r.getLong("assigned"),
                r.getLong("in_progress"),r.getLong("pending_completion"),r.getLong("completed"),
                r.getLong("cancelled"),r.getLong("overdue"))).single();
    }

    @Transactional(readOnly=true)
    public Page list(String username, String role, String q, TrainingPolicy.Status status, int page, int size) {
        var actor = activeActor(username, role);
        rejectAdmin(actor);
        var date = today();
        String where = FROM + SCOPE + FILTER;
        long total = filtered("SELECT COUNT(*) " + where, actor, q, status).query(Long.class).single();
        var rows = filtered(SELECT + where + " ORDER BY t.updated_at DESC,t.id DESC LIMIT :size OFFSET :offset", actor,q,status)
            .param("size",size).param("offset",(long)page*size).query(mapper(date)).list();
        return new Page(rows,total,page,size);
    }

    @Transactional(readOnly=true)
    public List<History> history(String username, String role, long id, int page) {
        var actor = activeActor(username, role);
        rejectAdmin(actor);
        if (scoped("SELECT t.id " + FROM + SCOPE + " AND t.id=:id", actor).param("id",id)
                .query(Long.class).optional().isEmpty()) throw missing();
        return db.sql("""
            SELECT h.*,a.full_name AS actor_name FROM training_history h
            JOIN user_accounts a ON a.id=h.actor_id WHERE h.enrollment_id=:id
            ORDER BY h.id DESC LIMIT 50 OFFSET :offset
            """).param("id",id).param("offset",(long)page*50).query((r,i)->new History(r.getLong("id"),r.getString("actor_name"),
                r.getString("action"),r.getString("previous_status"),r.getString("new_status"),
                r.getObject("previous_progress",Integer.class),r.getInt("new_progress"),r.getString("reason"),
                r.getObject("occurred_at",LocalDateTime.class))).list();
    }

    @Transactional(readOnly=true)
    public List<EmployeeOption> employees(String username, String role, String q) {
        var actor = activeActor(username,role);
        if (!canAssign(role)) throw forbidden();
        return db.sql("SELECT e.id,e.full_name,e.username FROM user_accounts e WHERE e.active=1 AND e.role='EMPLOYEE' AND "
                + PersonSearch.PREDICATE + " AND EXISTS (SELECT 1 FROM manager_employee_scope m WHERE m.employee_id=e.id AND (:role='HR' OR m.manager_id=:actor)) ORDER BY e.full_name,e.id LIMIT 50")
            .param("role",role).param("actor",actor.id()).param("person",PersonSearch.pattern(q))
            .query((r,i)->new EmployeeOption(r.getLong(1),r.getString(2),r.getString(3))).list();
    }

    @Transactional(readOnly=true)
    public List<CourseOption> courses(String username, String role, String q) {
        activeActor(username,role);
        if (!canAssign(role)) throw forbidden();
        return db.sql("""
            SELECT c.id,c.title,s.name,c.target_level FROM skill_courses c JOIN skills s ON s.id=c.skill_id
            WHERE c.active=1 AND (:q='' OR LOCATE(:q,c.title)>0 OR LOCATE(:q,s.name)>0)
            ORDER BY c.title,c.id LIMIT 50
            """).param("q",q.strip()).query((r,i)->new CourseOption(r.getLong(1),r.getString(2),r.getString(3),r.getInt(4))).list();
    }

    @Transactional(isolation=Isolation.READ_COMMITTED)
    public Enrollment assign(String username, String role, TrainingController.Assignment input) {
        if (input.dueOn()!=null && input.dueOn().isBefore(today())) throw bad("Hạn học không được ở quá khứ.");
        var actor = activeActor(username,role);
        if (!canAssign(role)) throw forbidden();
        var employee = lockPair(actor,input.employeeId(),role);
        requireAssignedManager(employee.id());
        if (input.tasks()==null || input.tasks().size()<2 || input.tasks().size()>12) throw bad("Cần 2–12 nhiệm vụ học tập.");
        var titles=new java.util.HashSet<String>();
        for (var task : input.tasks()) {
            if (task==null || task.title()==null || task.title().isBlank() || task.objective()==null || task.objective().isBlank()
                || task.title().strip().length()>150 || task.objective().strip().length()>500) throw bad("Nhiệm vụ cần tên và yêu cầu kết quả.");
            if (!titles.add(task.title().strip().toLowerCase(java.util.Locale.ROOT))) throw bad("Tên nhiệm vụ không được trùng.");
        }
        if (!employee.active()) throw conflict("Tài khoản nhân viên đang bị khóa.");
        var course = db.sql("SELECT id,skill_id,title,target_level,resource_url,active FROM skill_courses WHERE id=:id FOR UPDATE")
            .param("id",input.courseId()).query((r,i)->new Course(r.getLong(1),r.getLong(2),r.getString(3),r.getInt(4),r.getString(5),r.getBoolean(6)))
            .optional().orElseThrow(TrainingService::missing);
        if (!course.active()) throw conflict("Khóa học đã ngừng hoạt động.");
        String skill = db.sql("SELECT name FROM skills WHERE id=:id").param("id",course.skillId()).query(String.class).single();
        try {
            db.sql("""
                INSERT INTO training_enrollments(employee_id,course_id,assigned_by,skill_id,course_title,skill_name,target_level,resource_url,due_on)
                VALUES (:employee,:course,:actor,:skill,:title,:name,:level,:url,:due)
                """).param("employee",employee.id()).param("course",course.id()).param("actor",actor.id())
                .param("skill",course.skillId()).param("title",course.title()).param("name",skill).param("level",course.targetLevel())
                .param("url",course.url()).param("due",input.dueOn()).update();
        } catch (DuplicateKeyException ex) { throw conflict("Nhân viên đã có lượt học đang hoạt động cho khóa này."); }
        long id = db.sql("SELECT id FROM training_enrollments WHERE employee_id=:employee AND course_id=:course AND active_slot=1 FOR UPDATE")
            .param("employee",employee.id()).param("course",course.id()).query(Long.class).single();
        int sequence=0;
        for (var task : input.tasks()) {
            db.sql("""
                INSERT INTO training_learning_tasks(enrollment_id,sequence_no,title,objective) VALUES (:id,:seq,:title,:objective)
                """).param("id",id).param("seq",++sequence).param("title",task.title().strip())
                .param("objective",task.objective().strip()).update();
        }
        audit(id,actor.id(),"ASSIGN",null,"ASSIGNED",null,0,input.reason());
        trainingEvent(TRAIN_ASSIGNED,employee.id(),id,0);
        if (role.equals("HR")) trainingEvent(TRAIN_MANAGER_ASSIGNED,employee.id(),id,0);
        return byId(id);
    }

    @Transactional(isolation=Isolation.READ_COMMITTED)
    public Enrollment change(String username, String role, long id, TrainingPolicy.Action action, long version,
                             Integer progress, String reason, Long taskId) {
        var actor = activeActor(username,role);
        boolean employeeAction = action==TrainingPolicy.Action.PROGRESS || action==TrainingPolicy.Action.SUBMIT;
        if (!(employeeAction ? role.equals("EMPLOYEE") : action==TrainingPolicy.Action.CANCEL ? canAssign(role) : role.equals("MANAGER"))) throw forbidden();
        var old=lockEnrollment(actor,id,version,action==TrainingPolicy.Action.CANCEL);
        if (action==TrainingPolicy.Action.PROGRESS) throw conflict("Tiến độ được tính từ các nhiệm vụ đã được Manager chấp nhận.");
        var counts=taskCount(id);
        if (action!=TrainingPolicy.Action.CANCEL && counts.total()==0) throw conflict("Lượt học cũ chưa có lộ trình. Hủy và phân công lại nếu cần.");
        if (action==TrainingPolicy.Action.SUBMIT || action==TrainingPolicy.Action.CONFIRM) {
            requireAssignedManager(old.employeeId());
            if (counts.accepted()!=counts.total()) throw conflict("Tất cả nhiệm vụ phải được Manager chấp nhận.");
        }
        TrainingPolicy.State next;
        try { next=TrainingPolicy.transition(new TrainingPolicy.State(TrainingPolicy.Status.valueOf(old.status()),old.progress()),action,progress,reason); }
        catch (IllegalArgumentException ex) { throw bad("Tiến độ hoặc lý do không hợp lệ."); }
        catch (IllegalStateException ex) { throw conflict("Không thể thực hiện thao tác ở trạng thái hiện tại."); }
        if (action==TrainingPolicy.Action.RETURN) {
            if (taskId==null) throw bad("Chọn nhiệm vụ cần bổ sung.");
            var task=lockTask(id,taskId);
            if (!task.status().equals("ACCEPTED")) throw conflict("Nhiệm vụ chưa được chấp nhận.");
            updateTask(task,actor.id(),"RETURNED",task.resultText(),task.evidenceUrl(),reason);
            var after=taskCount(id);
            next=new TrainingPolicy.State(TrainingPolicy.Status.IN_PROGRESS,TrainingTaskPolicy.progress(after.accepted(),after.total()));
        }
        updateEnrollment(old,actor.id(),next,action.name(),reason);
        long revision=old.version()+1;
        switch (action) {
            case SUBMIT -> trainingEvent(TRAIN_COMPLETION_REQUEST,old.employeeId(),id,revision);
            case CONFIRM -> {
                trainingEvent(TRAIN_COMPLETED,old.employeeId(),id,revision);
                trainingEvent(TRAIN_HR_COMPLETED,old.employeeId(),id,revision);
                createRecognition(id,actor.id());
            }
            case RETURN -> {
                trainingEvent(TRAIN_TASK_RETURNED,old.employeeId(),id,revision);
                trainingEvent(TRAIN_HR_ACTIVITY,old.employeeId(),id,revision);
            }
            case CANCEL -> {
                trainingEvent(TRAIN_CANCELLED,old.employeeId(),id,revision);
                if (role.equals("MANAGER")) trainingEvent(TRAIN_HR_CANCELLED,old.employeeId(),id,revision);
            }
            case PROGRESS -> { }
        }
        return byId(id);
    }

    @Transactional(readOnly=true)
    public TaskPage tasks(String username,String role,long id) {
        var actor=activeActor(username,role);
        var enrollment=visibleEnrollment(actor,id);
        var items=db.sql("SELECT * FROM training_learning_tasks WHERE enrollment_id=:id ORDER BY sequence_no")
            .param("id",id).query(TrainingService::task).list();
        return new TaskPage(items,enrollment.version(),enrollment.status());
    }

    @Transactional(readOnly=true)
    public List<TaskEvent> taskHistory(String username,String role,long id,long taskId,int page) {
        var actor=activeActor(username,role);
        visibleEnrollment(actor,id);
        if (db.sql("SELECT id FROM training_learning_tasks WHERE id=:task AND enrollment_id=:id")
            .param("task",taskId).param("id",id).query(Long.class).optional().isEmpty()) throw missing();
        return db.sql("""
            SELECT h.*,a.full_name AS actor_name FROM training_task_history h JOIN user_accounts a ON a.id=h.actor_id
            WHERE h.task_id=:task ORDER BY h.id DESC LIMIT 50 OFFSET :offset
            """).param("task",taskId).param("offset",(long)page*50)
            .query((r,i)->new TaskEvent(r.getLong("id"),r.getString("actor_name"),r.getString("previous_status"),
                r.getString("new_status"),r.getString("result_text"),r.getString("evidence_url"),r.getString("reason"),
                r.getObject("occurred_at",LocalDateTime.class))).list();
    }

    @Transactional(isolation=Isolation.READ_COMMITTED)
    public Enrollment taskResult(String username,long id,long taskId,TrainingController.TaskResult input) {
        var actor=activeActor(username,"EMPLOYEE");
        var old=lockEnrollment(actor,id,input.version(),false);
        requireLearningOpen(old);
        var task=lockTask(id,taskId);
        String result=input.result()==null?null:input.result().strip();
        String evidence; TrainingTaskPolicy.Status next;
        try {
            next=TrainingTaskPolicy.submit(TrainingTaskPolicy.Status.valueOf(task.status()),result);
            evidence=TrainingTaskPolicy.evidence(input.evidenceUrl());
        } catch (IllegalArgumentException ex) { throw bad("Nhập báo cáo kết quả 20–2000 ký tự và URL HTTPS hợp lệ (nếu có)."); }
        catch (IllegalStateException ex) { throw conflict("Nhiệm vụ đang chờ đánh giá hoặc đã được chấp nhận."); }
        updateTask(task,actor.id(),next.name(),result,evidence,null);
        updateTaskProgress(old,actor.id(),"Nộp kết quả: "+task.title());
        trainingEvent(TRAIN_TASK_SUBMITTED,old.employeeId(),id,old.version()+1);
        trainingEvent(TRAIN_HR_ACTIVITY,old.employeeId(),id,old.version()+1);
        return byId(id);
    }

    @Transactional(isolation=Isolation.READ_COMMITTED)
    public Enrollment taskReview(String username,long id,long taskId,TrainingController.TaskReview input) {
        var actor=activeActor(username,"MANAGER");
        var old=lockEnrollment(actor,id,input.version(),false);
        requireLearningOpen(old);
        var task=lockTask(id,taskId);
        TrainingTaskPolicy.Status next;
        try { next=TrainingTaskPolicy.review(TrainingTaskPolicy.Status.valueOf(task.status()),input.accepted(),input.reason()); }
        catch (IllegalArgumentException ex) { throw bad("Cần lý do khi trả lại nhiệm vụ."); }
        catch (IllegalStateException ex) { throw conflict("Nhiệm vụ chưa được nộp kết quả."); }
        updateTask(task,actor.id(),next.name(),task.resultText(),task.evidenceUrl(),input.reason());
        updateTaskProgress(old,actor.id(),(input.accepted()?"Chấp nhận: ":"Trả lại: ")+task.title());
        trainingEvent(input.accepted()?TRAIN_TASK_ACCEPTED:TRAIN_TASK_RETURNED,old.employeeId(),id,old.version()+1);
        trainingEvent(TRAIN_HR_ACTIVITY,old.employeeId(),id,old.version()+1);
        return byId(id);
    }

    private void updateTaskProgress(Locked old,long actor,String reason) {
        var counts=taskCount(old.id());
        var next=new TrainingPolicy.State(TrainingPolicy.Status.IN_PROGRESS,TrainingTaskPolicy.progress(counts.accepted(),counts.total()));
        updateEnrollment(old,actor,next,"PROGRESS",reason);
    }
    private void updateEnrollment(Locked old,long actor,TrainingPolicy.State next,String action,String reason) {
        int changed=db.sql("""
            UPDATE training_enrollments SET status=:status,progress=:progress,version=version+1,
                updated_at=CURRENT_TIMESTAMP(6),completed_at=CASE WHEN :status='COMPLETED' THEN CURRENT_TIMESTAMP(6) ELSE NULL END
            WHERE id=:id AND version=:version
            """).param("status",next.status().name()).param("progress",next.progress()).param("id",old.id()).param("version",old.version()).update();
        if (changed!=1) throw conflict("Dữ liệu đã thay đổi. Hãy tải lại.");
        audit(old.id(),actor,action,old.status(),next.status().name(),old.progress(),next.progress(),reason);
    }
    @Transactional(readOnly=true)
    public Enrollment detail(String username,String role,long id) {
        return visibleEnrollment(activeActor(username,role),id);
    }
    private Enrollment visibleEnrollment(Account actor,long id) {
        rejectAdmin(actor);
        return scoped(SELECT+FROM+SCOPE+" AND t.id=:id",actor).param("id",id).query(mapper(today())).optional().orElseThrow(TrainingService::missing);
    }
    private Locked lockEnrollment(Account actor,long id,long version,boolean cancel) {
        long employeeId=db.sql("SELECT employee_id FROM training_enrollments WHERE id=:id").param("id",id)
            .query(Long.class).optional().orElseThrow(TrainingService::missing);
        if (actor.role().equals("EMPLOYEE") && employeeId!=actor.id()) throw missing();
        var employee=lockPair(actor,employeeId,actor.role());
        if (!employee.active() && !cancel) throw conflict("Tài khoản nhân viên đang bị khóa.");
        var old=db.sql("SELECT id,employee_id,status,progress,version FROM training_enrollments WHERE id=:id FOR UPDATE")
            .param("id",id).query((r,i)->new Locked(r.getLong(1),r.getLong(2),r.getString(3),r.getInt(4),r.getLong(5)))
            .optional().orElseThrow(TrainingService::missing);
        if (old.employeeId()!=employee.id()) throw missing();
        if (old.version()!=version) throw conflict("Dữ liệu đã thay đổi. Hãy tải lại.");
        return old;
    }
    private static void requireLearningOpen(Locked old) {
        if (!old.status().equals("ASSIGNED") && !old.status().equals("IN_PROGRESS")) throw conflict("Lượt học không còn cho phép cập nhật nhiệm vụ.");
    }
    private Task lockTask(long id,long taskId) {
        return db.sql("SELECT * FROM training_learning_tasks WHERE enrollment_id=:id AND id=:task FOR UPDATE")
            .param("id",id).param("task",taskId).query(TrainingService::task).optional().orElseThrow(TrainingService::missing);
    }
    private static Task task(java.sql.ResultSet r,int i) throws java.sql.SQLException {
        return new Task(r.getLong("id"),r.getInt("sequence_no"),r.getString("title"),r.getString("objective"),r.getString("status"),
            r.getString("result_text"),r.getString("evidence_url"),r.getString("review_reason"),r.getObject("updated_at",LocalDateTime.class));
    }
    private TaskCount taskCount(long id) {
        return db.sql("SELECT COUNT(*) AS total,COALESCE(SUM(status='ACCEPTED'),0) AS accepted FROM training_learning_tasks WHERE enrollment_id=:id")
            .param("id",id).query((r,i)->new TaskCount(r.getLong(1),r.getLong(2))).single();
    }
    private void updateTask(Task task,long actor,String status,String result,String evidence,String reason) {
        String note=reason==null||reason.isBlank()?null:reason.strip();
        db.sql("""
            UPDATE training_learning_tasks SET status=:status,result_text=:result,evidence_url=:evidence,review_reason=:reason,
                updated_at=CURRENT_TIMESTAMP(6) WHERE id=:task
            """).param("status",status).param("result",result).param("evidence",evidence).param("reason",note).param("task",task.id()).update();
        db.sql("""
            INSERT INTO training_task_history(task_id,actor_id,previous_status,new_status,result_text,evidence_url,reason)
            VALUES (:task,:actor,:previous,:status,:result,:evidence,:reason)
            """).param("task",task.id()).param("actor",actor).param("previous",task.status()).param("status",status)
            .param("result",result).param("evidence",evidence).param("reason",note).update();
    }
    private static boolean canAssign(String role) { return role.equals("HR") || role.equals("MANAGER"); }
    private void requireAssignedManager(long employee) {
        if (db.sql("SELECT manager_id FROM manager_employee_scope WHERE employee_id=:employee").param("employee",employee)
            .query(Long.class).optional().isEmpty()) throw conflict("Nhân viên chưa có Manager trực tiếp còn hiệu lực.");
    }

    private Account activeActor(String username,String role) {
        var account=db.sql("SELECT id,username,role,active FROM user_accounts WHERE username=:username")
            .param("username",username).query(TrainingService::account).optional().orElseThrow(TrainingService::forbidden);
        if (!account.active() || !account.role().equals(role)) throw forbidden();
        return account;
    }
    // All mutations lock account rows in ascending order, then course/enrollment rows.
    private Account lockPair(Account actor,long employeeId,String role) {
        long first=Math.min(actor.id(),employeeId), second=Math.max(actor.id(),employeeId);
        var a=lock(first); var b=first==second?a:lock(second);
        var current=actor.id()==first?a:b;
        var employee=employeeId==first?a:b;
        if (!current.active() || !current.role().equals(role) || !current.username().equals(actor.username())) throw forbidden();
        if (!employee.role().equals("EMPLOYEE")) throw missing();
        if (role.equals("MANAGER") && db.sql("SELECT employee_id FROM manager_employee_scope WHERE employee_id=:employee AND manager_id=:manager")
            .param("employee",employeeId).param("manager",actor.id()).query(Long.class).optional().isEmpty()) throw missing();
        return employee;
    }
    private Account lock(long id) {
        return db.sql("SELECT id,username,role,active FROM user_accounts WHERE id=:id FOR UPDATE").param("id",id)
            .query(TrainingService::account).optional().orElseThrow(TrainingService::missing);
    }
    private static Account account(java.sql.ResultSet r,int i) throws java.sql.SQLException {
        return new Account(r.getLong(1),r.getString(2),r.getString(3),r.getBoolean(4));
    }
    private void audit(long id,long actor,String action,String oldStatus,String status,Integer oldProgress,int progress,String reason) {
        db.sql("""
            INSERT INTO training_history(enrollment_id,actor_id,action,previous_status,new_status,previous_progress,new_progress,reason)
            VALUES (:id,:actor,:action,:oldStatus,:status,:oldProgress,:progress,:reason)
            """).param("id",id).param("actor",actor).param("action",action).param("oldStatus",oldStatus)
            .param("status",status).param("oldProgress",oldProgress).param("progress",progress)
            .param("reason",reason==null||reason.isBlank()?null:reason.strip()).update();
    }
    private Enrollment byId(long id) {
        return db.sql(SELECT+FROM+" WHERE t.id=:id").param("id",id).query(mapper(today())).single();
    }
    private JdbcClient.StatementSpec scoped(String sql,Account actor) {
        return db.sql(sql).param("role",actor.role()).param("actor",actor.id());
    }
    private JdbcClient.StatementSpec filtered(String sql,Account actor,String q,TrainingPolicy.Status status) {
        return scoped(sql,actor).param("status",status==null?null:status.name()).param("person",PersonSearch.pattern(q)).param("q",q.strip());
    }
    private static RowMapper<Enrollment> mapper(LocalDate today) {
        return (r,i)->{
            LocalDate due=r.getObject("due_on",LocalDate.class); String status=r.getString("status");
            boolean overdue=due!=null&&due.isBefore(today)&&!status.equals("COMPLETED")&&!status.equals("CANCELLED");
            return new Enrollment(r.getLong("id"),r.getLong("employee_id"),r.getString("employee_name"),r.getBoolean("employee_active"),
                r.getLong("course_id"),r.getString("course_title"),r.getLong("skill_id"),r.getString("skill_name"),r.getInt("target_level"),
                r.getString("resource_url"),due,status,r.getInt("progress"),r.getLong("version"),r.getObject("assigned_at",LocalDateTime.class),
                r.getObject("updated_at",LocalDateTime.class),r.getObject("completed_at",LocalDateTime.class),overdue);
        };
    }
    private static LocalDate today(){return LocalDate.now(BUSINESS_ZONE);}
    private static void rejectAdmin(Account actor){if(actor.role().equals("ADMIN"))throw forbidden();}
    private static ResponseStatusException forbidden(){return new ResponseStatusException(HttpStatus.FORBIDDEN);}
    private static ResponseStatusException missing(){return new ResponseStatusException(HttpStatus.NOT_FOUND,"Không tìm thấy dữ liệu đào tạo.");}
    private static ResponseStatusException conflict(String text){return new ResponseStatusException(HttpStatus.CONFLICT,text);}
    private static ResponseStatusException bad(String text){return new ResponseStatusException(HttpStatus.BAD_REQUEST,text);}
}
