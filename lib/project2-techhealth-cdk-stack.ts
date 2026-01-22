import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as rds from 'aws-cdk-lib/aws-rds';
import * as iam from 'aws-cdk-lib/aws-iam';

export class Project2TechhealthCdkStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // ==========================================
    // VPC Configuration
    // ==========================================
    const vpc = new ec2.Vpc(this, 'TechHealthVPC', {
      vpcName: 'TechHealth-VPC',
      ipAddresses: ec2.IpAddresses.cidr('10.0.0.0/16'),
      maxAzs: 2, // Use 2 Availability Zones
      natGateways: 0, // No NAT Gateway - cost savings!
      
      subnetConfiguration: [
        {
          name: 'Public',
          subnetType: ec2.SubnetType.PUBLIC,
          cidrMask: 24,
        },
        {
          name: 'Private',
          subnetType: ec2.SubnetType.PRIVATE_ISOLATED,
          cidrMask: 24,
        },
      ],
    });

    // ==========================================
    // Security Group for EC2
    // ==========================================
    const ec2SecurityGroup = new ec2.SecurityGroup(this, 'EC2SecurityGroup', {
      vpc,
      securityGroupName: 'ec2-web-server-sg',
      description: 'Security group for EC2 web server',
      allowAllOutbound: true,
    });

    // Allow SSH from your IP only
    ec2SecurityGroup.addIngressRule(
      ec2.Peer.ipv4('YOUR_IP_HERE/32'),  // Replace with your IP before deploying
      ec2.Port.tcp(22),
      'Allow SSH from my IP'
    );

    // ==========================================
    // Security Group for RDS
    // ==========================================
    const rdsSecurityGroup = new ec2.SecurityGroup(this, 'RDSSecurityGroup', {
      vpc,
      securityGroupName: 'rds-database-sg',
      description: 'Security group for RDS MySQL database',
      allowAllOutbound: false, // No outbound needed for database
    });

    // Allow MySQL traffic from EC2 only
    rdsSecurityGroup.addIngressRule(
      ec2SecurityGroup,
      ec2.Port.tcp(3306),
      'Allow MySQL from EC2 instances'
    );

    // ==========================================
    // IAM Role for EC2
    // ==========================================
    const ec2Role = new iam.Role(this, 'EC2Role', {
      assumedBy: new iam.ServicePrincipal('ec2.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('AmazonSSMManagedInstanceCore'),
      ],
    });

    // ==========================================
    // EC2 Instance
    // ==========================================
    const ec2Instance = new ec2.Instance(this, 'WebServer', {
      instanceName: 'TechHealth-WebServer',
      vpc,
      vpcSubnets: {
        subnetType: ec2.SubnetType.PUBLIC,
        availabilityZones: [vpc.availabilityZones[0]], // Deploy in first AZ
      },
      instanceType: ec2.InstanceType.of(
        ec2.InstanceClass.T2,
        ec2.InstanceSize.MICRO
      ),
      machineImage: ec2.MachineImage.latestAmazonLinux2023(),
      securityGroup: ec2SecurityGroup,
      role: ec2Role,
      keyName: 'techhealth-key', // Your key pair name
    });

    // Add user data to install MySQL client
    ec2Instance.addUserData(
      '#!/bin/bash',
      'yum update -y',
      'yum install -y mysql',
      'echo "MySQL client installed successfully" > /tmp/install-status.txt'
    );

    // ==========================================
    // RDS Database
    // ==========================================
    const dbInstance = new rds.DatabaseInstance(this, 'PatientDatabase', {
      instanceIdentifier: 'techhealth-patient-db',
      engine: rds.DatabaseInstanceEngine.mysql({
        version: rds.MysqlEngineVersion.VER_8_0_40,
      }),
      vpc,
      vpcSubnets: {
        subnetType: ec2.SubnetType.PRIVATE_ISOLATED,
      },
      instanceType: ec2.InstanceType.of(
        ec2.InstanceClass.T3,
        ec2.InstanceSize.MICRO
      ),
      credentials: rds.Credentials.fromGeneratedSecret('admin'), // Auto-generate password
      multiAz: true, // High availability
      allocatedStorage: 20, // 20 GB storage
      maxAllocatedStorage: 25, // Auto-scaling limit
      databaseName: 'patientdb',
      securityGroups: [rdsSecurityGroup],
      backupRetention: cdk.Duration.days(0), // No backups for testing - cost savings
      deleteAutomatedBackups: true,
      removalPolicy: cdk.RemovalPolicy.DESTROY, // Allow deletion
      deletionProtection: false, // Allow deletion
    });

    // ==========================================
    // Outputs
    // ==========================================
    new cdk.CfnOutput(this, 'VPCId', {
      value: vpc.vpcId,
      description: 'VPC ID',
    });

    new cdk.CfnOutput(this, 'EC2InstanceId', {
      value: ec2Instance.instanceId,
      description: 'EC2 Instance ID',
    });

    new cdk.CfnOutput(this, 'EC2PublicIP', {
      value: ec2Instance.instancePublicIp,
      description: 'EC2 Public IP Address',
    });

    new cdk.CfnOutput(this, 'RDSEndpoint', {
      value: dbInstance.dbInstanceEndpointAddress,
      description: 'RDS Endpoint Address',
    });

    new cdk.CfnOutput(this, 'RDSSecretName', {
      value: dbInstance.secret?.secretName || 'N/A',
      description: 'RDS Secret Name (contains password)',
    });
  }
}