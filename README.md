# TechHealth Inc. - AWS Infrastructure Migration to CDK

## 📋 Project Overview

This project demonstrates the migration of TechHealth Inc.'s manually-created AWS infrastructure to Infrastructure as Code using AWS CDK with TypeScript. TechHealth is a healthcare technology company with a patient portal web application that was built through the AWS Console 5 years ago without proper version control or infrastructure documentation.

## 🎯 Problem Statement

**Original Issues:**
- All infrastructure created manually via AWS Console
- No version control of infrastructure changes
- Difficult to replicate environments
- Hard to track who made what changes
- No automated testing of infrastructure
- Infrastructure documentation was outdated
- All resources in public subnets (security risk)
- No proper network segmentation

## 🏗️ Architecture Solution

### New Infrastructure Design

![TechHealth Architecture](architecture/techhealth-architecture.png)

**Key Components:**
- **VPC** spanning 2 Availability Zones for high availability
- **Public Subnets** (10.0.1.0/24, 10.0.2.0/24) - Houses EC2 web server
- **Private Subnets** (10.0.101.0/24, 10.0.102.0/24) - Isolates RDS database
- **Internet Gateway** - Provides public subnet internet access
- **Security Groups** - Implements least-privilege access control
- **Multi-AZ RDS** - Ensures database high availability

### Network Architecture
```
AWS Region (us-west-1)
├── VPC (10.0.0.0/16)
│   ├── Internet Gateway
│   │
│   ├── Availability Zone 1a
│   │   ├── Public Subnet (10.0.1.0/24)
│   │   │   └── EC2 Instance (t2.micro)
│   │   │       └── Security Group: SSH from my IP only
│   │   │
│   │   └── Private Subnet (10.0.101.0/24)
│   │       └── RDS MySQL Primary
│   │           └── Security Group: MySQL from EC2 only
│   │
│   └── Availability Zone 1b
│       ├── Public Subnet (10.0.2.0/24)
│       │   └── (Reserved for future HA)
│       │
│       └── Private Subnet (10.0.102.0/24)
│           └── RDS MySQL Standby (Multi-AZ)
```

## 🔐 Security Implementation

### Principle of Least Privilege

**EC2 Security Group:**
- **Inbound:** SSH (port 22) from my IP only (162.199.95.253/32)
- **Outbound:** All traffic (to reach RDS and install packages)

**RDS Security Group:**
- **Inbound:** MySQL (port 3306) from EC2 security group only
- **Outbound:** None (database doesn't need outbound access)

### Key Security Features

✅ **Network Isolation** - Database in private subnet, no direct internet access  
✅ **Security Groups** - Firewall rules limiting traffic to only what's necessary  
✅ **Secrets Management** - RDS credentials auto-generated and stored in AWS Secrets Manager  
✅ **Multi-AZ Database** - Automatic failover for high availability  
✅ **IAM Roles** - EC2 instance uses IAM role instead of access keys  

## 💰 Cost Optimization

**Design Decisions for Minimal Cost:**

- ❌ **No NAT Gateway** - Saved ~$32/month ($0.045/hour)
- ✅ **t2.micro EC2** - Free tier eligible (750 hours/month)
- ✅ **db.t3.micro RDS** - Minimum cost option (~$12/month)
- ✅ **Single EC2 instance** - Added second AZ for future scaling only
- ✅ **No backups** - Disabled automated backups for testing (0-day retention)
- ✅ **Immediate destruction** - All resources deleted after testing

**Total Project Cost: ~$0.20** (1 hour of testing)

## 🛠️ Technologies Used

- **AWS CDK** - Infrastructure as Code framework
- **TypeScript** - Programming language for CDK
- **AWS VPC** - Virtual Private Cloud networking
- **Amazon EC2** - Web server compute (t2.micro)
- **Amazon RDS** - MySQL database (db.t3.micro, Multi-AZ)
- **AWS Secrets Manager** - Secure credential storage
- **AWS IAM** - Identity and access management
- **Node.js** - Runtime for CDK

## 📁 Repository Structure
```
project2-techhealth-cdk/
├── README.md                          # This file
├── architecture/
│   └── techhealth-architecture.png    # Architecture diagram
├── bin/
│   └── project2-techhealth-cdk.ts     # CDK app entry point
├── lib/
│   └── project2-techhealth-cdk-stack.ts  # Main infrastructure stack
├── docs/
│   └── screenshots/                   # Implementation evidence
│       ├── 01-ec2-rds-connection.png
│       ├── 02-vpc-overview.png
│       ├── 03-ec2-security-group.png
│       ├── 04-rds-security-group.png
│       ├── 05-ec2-instance.png
│       └── 06-rds-database.png
├── cdk.json                           # CDK configuration
├── package.json                       # Node.js dependencies
└── tsconfig.json                      # TypeScript configuration
```

## 🚀 Deployment Instructions

### Prerequisites

1. **AWS CLI** configured with credentials
```bash
   aws configure
```

2. **Node.js** (v14+) and npm installed
```bash
   node --version
   npm --version
```

3. **AWS CDK** installed globally
```bash
   npm install -g aws-cdk
   cdk --version
```

4. **CDK Bootstrap** (one-time per account/region)
```bash
   cdk bootstrap
```

5. **EC2 Key Pair** for SSH access
```bash
   aws ec2 create-key-pair --key-name techhealth-key \
     --query 'KeyMaterial' --output text > ~/techhealth-key.pem
   chmod 400 ~/techhealth-key.pem
```

### Installation

1. **Clone the repository**
```bash
   git clone <your-repo-url>
   cd project2-techhealth-cdk
```

2. **Install dependencies**
```bash
   npm install
```

3. **Update your IP address** (in `lib/project2-techhealth-cdk-stack.ts`)
```typescript
   // Line 47: Replace with your IP
   ec2SecurityGroup.addIngressRule(
     ec2.Peer.ipv4('YOUR-IP-HERE/32'),
     ec2.Port.tcp(22),
     'Allow SSH from my IP'
   );
```

4. **Build the TypeScript code**
```bash
   npm run build
```

### Deploy

1. **Preview changes**
```bash
   cdk synth    # Generate CloudFormation template
   cdk diff     # Show what will change
```

2. **Deploy to AWS**
```bash
   cdk deploy
```
   
   Type `y` when prompted. Deployment takes ~10-15 minutes.

3. **Save the outputs**
```
   Outputs:
   Project2TechhealthCdkStack.EC2PublicIP = x.x.x.x
   Project2TechhealthCdkStack.RDSEndpoint = xxx.rds.amazonaws.com
   Project2TechhealthCdkStack.RDSSecretName = xxx
```

## 🧪 Testing

### 1. Get Database Password
```bash
aws secretsmanager get-secret-value \
  --secret-id <RDSSecretName-from-outputs> \
  --query SecretString --output text
```

Copy the password value.

### 2. SSH into EC2
```bash
ssh -i ~/techhealth-key.pem ec2-user@<EC2PublicIP-from-outputs>
```

### 3. Install MySQL Client
```bash
sudo dnf install -y mariadb105
```

### 4. Connect to RDS
```bash
mysql -h <RDSEndpoint-from-outputs> -u admin -p
```

Enter the password when prompted.

### 5. Test Database
```sql
SHOW DATABASES;
USE patientdb;

CREATE TABLE patients (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100),
    age INT
);

INSERT INTO patients (name, age) VALUES ('John Doe', 45);
INSERT INTO patients (name, age) VALUES ('Jane Smith', 32);

SELECT * FROM patients;
```

You should see the data you inserted! ✅

### 6. Exit
```sql
EXIT;
```
```bash
exit
```

## 🧹 Cleanup

**IMPORTANT:** To avoid ongoing costs, destroy all resources after testing:
```bash
cdk destroy
```

Type `y` when prompted. This removes:
- EC2 instance
- RDS database
- VPC and all networking
- Security groups
- Secrets

## 📸 Implementation Evidence

All screenshots are located in `docs/screenshots/`:

1. **EC2 to RDS Connection** - Successful MySQL query from EC2 to RDS
2. **VPC Overview** - TechHealth-VPC with proper CIDR block
3. **EC2 Security Group** - SSH restricted to my IP only
4. **RDS Security Group** - MySQL access only from EC2
5. **EC2 Instance** - Running t2.micro instance
6. **RDS Database** - Multi-AZ MySQL database available

## 🔑 Key Design Decisions

### Why Separate Public and Private Subnets?

**Security through network isolation.** The database contains sensitive patient data and should never be directly accessible from the internet. By placing RDS in private subnets with no internet gateway route, we ensure the database can only be accessed through the EC2 web server.

### Why Multi-AZ for RDS but Not EC2?

**Different availability requirements.** The database is stateful and contains critical patient data - losing it would be catastrophic. Multi-AZ RDS provides automatic failover. The EC2 web server is stateless and can be quickly replaced if it fails. For a production system, we'd use an Auto Scaling Group with multiple EC2 instances.

### Why No NAT Gateway?

**Cost optimization for testing.** NAT Gateways cost ~$32/month plus data transfer fees. Since our EC2 instance is in a public subnet, it doesn't need a NAT Gateway. In production, if we had application servers in private subnets that needed internet access (for updates, API calls, etc.), we'd add a NAT Gateway.

### Why Auto-Generated Secrets?

**Security best practice.** Hard-coding passwords in code is a security risk. Using AWS Secrets Manager with auto-generated passwords ensures:
- Strong, random passwords
- Automatic rotation capability
- Encrypted storage
- Access logging via CloudTrail

## 📚 What I Learned

- **CDK TypeScript syntax** - How to define infrastructure using a real programming language
- **VPC networking** - Public vs private subnets, route tables, internet gateways
- **Security group design** - Implementing least-privilege access
- **Multi-AZ deployments** - High availability for databases
- **Cost optimization** - Balancing functionality with AWS costs
- **Infrastructure as Code benefits** - Version control, repeatability, documentation

## 🔮 Future Improvements

- [ ] Add Application Load Balancer for EC2 health checks
- [ ] Implement Auto Scaling Group for EC2 instances
- [ ] Add NAT Gateway for private subnet internet access
- [ ] Enable RDS automated backups with point-in-time recovery
- [ ] Implement AWS WAF for web application firewall
- [ ] Add CloudWatch alarms for monitoring
- [ ] Use AWS Certificate Manager for HTTPS
- [ ] Implement VPC Flow Logs for network traffic analysis
- [ ] Add AWS Backup for automated backup management
- [ ] Create separate dev/staging/prod environments

## 🤝 Contributing

This is a portfolio project demonstrating AWS CDK skills. Feedback and suggestions are welcome!

## 📝 License

This project is open source and available for educational purposes.

## 👤 Author

**Alan Nala**
- GitHub: [@elnala24](https://github.com/elnala24)
- LinkedIn: [Alan Nala](https://www.linkedin.com/in/alantommyle/)
- Email: elnala24@gmail.com

---

*This project was completed as part of my AWS Cloud Computing bootcamp portfolio - Project 2: Infrastructure Migration to CDK.*