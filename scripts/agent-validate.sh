#!/bin/bash

# =====================================================================
# Javits07 — Agent Validation Workflow (v2)
# =====================================================================
# Path: docs/test-log.md
# Workflow: Frontend Build -> Backend Build -> Backend Test -> Result
# =====================================================================

LOG_FILE="docs/test-log.md"
TIMESTAMP=$(date "+%Y-%m-%d %H:%M:%S")

# Khởi tạo log tạm thời
TMP_LOG="/tmp/javits_validation.log"
echo "## [$TIMESTAMP] Bắt đầu quy trình kiểm tra hệ thống..." > $TMP_LOG
echo "" >> $TMP_LOG

FAILED=0

# 1. Frontend Build
echo "--- 🛠 Bước 1: Build Frontend (@javits/web) ---"
pnpm -F @javits/web build > /tmp/web_build.log 2>&1
if [ $? -ne 0 ]; then
    FAILED=1
    echo "### ❌ [FRONTEND BUILD ERROR]" >> $TMP_LOG
    echo "\`\`\`" >> $TMP_LOG
    tail -n 20 /tmp/web_build.log >> $TMP_LOG
    echo "\`\`\`" >> $TMP_LOG
    echo "**TODO:** Sửa lỗi build frontend (typecheck/imports)." >> $TMP_LOG
fi

# 2. Backend Build (nếu bước 1 không lỗi hoặc vẫn muốn chạy tiếp)
if [ $FAILED -eq 0 ]; then
    echo "--- 🛠 Bước 2: Build Backend (@javits/api) ---"
    SKIP_ENV_VALIDATION=1 pnpm -F @javits/api build > /tmp/api_build.log 2>&1
    if [ $? -ne 0 ]; then
        FAILED=1
        echo "### ❌ [BACKEND BUILD ERROR]" >> $TMP_LOG
        echo "\`\`\`" >> $TMP_LOG
        tail -n 20 /tmp/api_build.log >> $TMP_LOG
        echo "\`\`\`" >> $TMP_LOG
        echo "**TODO:** Kiểm tra Prisma schema hoặc logic route trong API." >> $TMP_LOG
    fi
fi

# 3. Agent Test
if [ $FAILED -eq 0 ]; then
    echo "--- 🧪 Bước 3: Chạy Agent Test (Backend Tests) ---"
    pnpm -F @javits/api test > /tmp/api_test.log 2>&1
    if [ $? -ne 0 ]; then
        FAILED=1
        echo "### ❌ [AGENT TEST FAILED]" >> $TMP_LOG
        echo "\`\`\`" >> $TMP_LOG
        grep -A 10 "FAIL" /tmp/api_test.log >> $TMP_LOG
        echo "\`\`\`" >> $TMP_LOG
        echo "**TODO:** Fix logic code để pass các test cases phía trên." >> $TMP_LOG
    fi
fi

# KẾT QUẢ
if [ $FAILED -eq 1 ]; then
    echo "❌ Kiểm tra thất bại. Cập nhật log lỗi vào $LOG_FILE"
    cat $TMP_LOG > $LOG_FILE
    exit 1
else
    echo "✅ Kiểm tra thành công 100%. Làm sạch $LOG_FILE"
    echo "## ✅ [SUCCESS] All systems stable at $TIMESTAMP" > $LOG_FILE
    echo "Không còn lỗi cần fix. Agent có thể tiếp tục tính năng mới." >> $LOG_FILE
    exit 0
fi
