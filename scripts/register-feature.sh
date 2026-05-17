#!/bin/bash

# Usage: ./scripts/register-feature.sh [api|web|bot] "Feature description"

TYPE=$1
DESC=$2

if [ "$TYPE" == "api" ]; then
    FILE="docs/backend-features.md"
elif [ "$TYPE" == "web" ]; then
    FILE="docs/frontend-features.md"
elif [ "$TYPE" == "bot" ]; then
    FILE="docs/bot-features.md" # Giả định có file này sau
else
    echo "Usage: ./scripts/register-feature.sh [api|web|bot] \"Feature description\""
    exit 1
fi

echo "- [x] **$(date "+%Y-%m-%d")**: $DESC" >> $FILE
echo "✅ Đã ghi nhận tính năng mới vào $FILE"
